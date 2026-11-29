import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { canManageGroup, getSessionUser, isGroupMember } from '@/lib/auth-utils';
import { badRequest, forbidden, methodNotAllowed, notFound, ok, unauthorized } from '@/lib/http';
import { EXPENSE_TYPES, SPLIT_METHODS } from '@/lib/constants';
import { computeShares, isBillType, splitEqually } from '@/lib/bills';
import { isValidBillType } from '@/lib/expense-categories';
import { dayToUtcDate, round2, utcDateToDay } from '@/lib/month';
import { recordExpenseDeleted, recordExpenseUpdated } from '@/lib/expense-history';
import { clearPayerCredit, syncPayerCredit } from '@/lib/bill-collections';
import { hasPermission, PERMISSIONS } from '@/lib/permissions';
import { strings } from '@/lib/i18n';
import { isMonthClosed } from '@/lib/closings';
import { GROUP_CLOSED_MESSAGE, isGroupWritable } from '@/lib/groups';
import { refundAdvanceForBill } from '@/lib/advances';
import { withAudit } from '@/lib/with-audit';
import { invalidatePrefix } from '@/lib/cache';
import { advancesKey, billsListGroupPrefix, dashboardGroupPrefix } from '@/lib/cache-keys';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH' && req.method !== 'DELETE') {
    return methodNotAllowed(res, ['PATCH', 'DELETE']);
  }

  const sessionUser = await getSessionUser(req, res);
  if (!sessionUser) {
    return unauthorized(res, 'You must be signed in.');
  }

  const billId = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
  if (!billId) {
    return badRequest(res, 'Bill ID is required.');
  }

  const bill = await prisma.expenseEntry.findUnique({ where: { id: billId }, include: { group: { select: { status: true } } } });
  if (!bill || bill.type === EXPENSE_TYPES.BAZAR) {

    return notFound(res, 'Bill not found.');
  }

  if (!(await canManageGroup(bill.groupId, sessionUser))) {
    return forbidden(res, "Only this group's supervisor can change bills.");
  }

  if (!hasPermission(sessionUser, PERMISSIONS.BILL_MANAGE)) {
    return forbidden(res, strings.errors.permissionDenied);
  }

  if (!isGroupWritable(bill.group)) {
    return forbidden(res, GROUP_CLOSED_MESSAGE);
  }

  if (await isMonthClosed(bill.groupId, utcDateToDay(bill.date).slice(0, 7))) {
    return badRequest(res, strings.errors.billMonthClosed);
  }

  if (req.method === 'DELETE') {

    await prisma.$transaction(async (tx) => {
      await refundAdvanceForBill(tx, { expenseId: billId, actorId: sessionUser.id });
      await clearPayerCredit(tx, billId);
      await tx.expenseEntry.delete({ where: { id: billId } });
    });

    await recordExpenseDeleted({
      expenseId: billId,
      groupId: bill.groupId,
      actorId: sessionUser.id,
      previous: { amount: bill.amount, date: bill.date, note: bill.note }
    });

    invalidatePrefix(billsListGroupPrefix(bill.groupId));
    invalidatePrefix(advancesKey(bill.groupId));
    invalidatePrefix(dashboardGroupPrefix(bill.groupId));

    return ok(res, { deleted: true });
  }

  const { type, amount, date, note, splitMethod, shares, isReceived, payerId } = req.body as Record<string, unknown>;

  const data: Record<string, unknown> = {};

  if (type !== undefined) {
    if (!isBillType(type) || !(await isValidBillType(bill.groupId, type))) {
      return badRequest(res, 'Choose a cost type from this group’s list.');
    }
    data.type = type;
  }

  if (amount !== undefined) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      return badRequest(res, 'Amount must be a positive number.');
    }
    if (value > 100_000_000) {
      return badRequest(res, 'That amount looks wrong. Please check it.');
    }
    data.amount = round2(value);
  }

  if (date !== undefined) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return badRequest(res, 'A valid date (YYYY-MM-DD) is required.');
    }
    if (await isMonthClosed(bill.groupId, date.slice(0, 7))) {
      return badRequest(res, strings.errors.billMonthClosed);
    }
    data.date = dayToUtcDate(date);
  }

  if (note !== undefined) {
    data.note = typeof note === 'string' ? note.trim() : '';
  }

  if (isReceived !== undefined) {
    data.isReceived = isReceived === true;
  }

  if (payerId !== undefined) {
    if (payerId === null || payerId === '') {
      data.payerId = null;
    } else if (typeof payerId === 'string' && (await isGroupMember(bill.groupId, payerId))) {
      data.payerId = payerId;
    } else {
      return badRequest(res, 'The person who paid must be a member of this group.');
    }
  }

  if (Object.keys(data).length === 0 && splitMethod === undefined && shares === undefined) {
    return badRequest(res, 'Nothing to update.');
  }

  const total = (data.amount as number | undefined) ?? bill.amount;
  const method =
    splitMethod === undefined
      ? bill.splitMethod
      : splitMethod === SPLIT_METHODS.CUSTOM
        ? SPLIT_METHODS.CUSTOM
        : SPLIT_METHODS.EQUAL;

  const mustRecompute = data.amount !== undefined || splitMethod !== undefined || shares !== undefined;

  let computedShares: { userId: string; amount: number }[] | null = null;
  if (mustRecompute) {

    const shareInput =
      shares !== undefined
        ? shares
        : method === SPLIT_METHODS.CUSTOM
          ? (await prisma.expenseShare.findMany({ where: { expenseId: billId }, select: { userId: true, amount: true } }))
          : undefined;

    const keepsHolders =
      method === SPLIT_METHODS.EQUAL &&
      bill.splitMethod === SPLIT_METHODS.EQUAL &&
      splitMethod === undefined &&
      shares === undefined;
    const holders = keepsHolders
      ? await prisma.expenseShare.findMany({
          where: { expenseId: billId },
          select: { userId: true },
          orderBy: { id: 'asc' }
        })
      : [];

    if (holders.length > 0) {
      computedShares = splitEqually(total, holders.map((h) => h.userId));
    } else {
      const computed = await computeShares({ groupId: bill.groupId, total, splitMethod: method, shares: shareInput });
      if (!computed.ok) {
        return badRequest(res, computed.error);
      }
      computedShares = computed.shares;
    }
    data.splitMethod = method;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (computedShares) {
      await tx.expenseShare.deleteMany({ where: { expenseId: billId } });
      await tx.expenseShare.createMany({
        data: computedShares.map((s) => ({ expenseId: billId, userId: s.userId, amount: s.amount }))
      });
    }
    const entry = await tx.expenseEntry.update({
      where: { id: billId },
      data,
      include: { shares: { include: { user: { select: { id: true, name: true } } } } }
    });
    await syncPayerCredit(tx, { expenseId: billId, recordedById: sessionUser.id });
    return entry;
  });

  await recordExpenseUpdated({
    expenseId: billId,
    groupId: bill.groupId,
    actorId: sessionUser.id,
    previous: { amount: bill.amount, date: bill.date, note: bill.note },
    next: { amount: updated.amount, date: updated.date, note: updated.note }
  });

  invalidatePrefix(billsListGroupPrefix(bill.groupId));
  invalidatePrefix(dashboardGroupPrefix(bill.groupId));

  return ok(res, {
    bill: {
      id: updated.id,
      type: updated.type,
      amount: round2(updated.amount),
      date: utcDateToDay(updated.date),
      note: updated.note ?? '',
      isReceived: updated.isReceived,
      splitMethod: updated.splitMethod,
      shares: updated.shares.map((s) => ({ userId: s.userId, userName: s.user.name, amount: round2(s.amount) }))
    }
  });
}

export default withAudit(handler);
