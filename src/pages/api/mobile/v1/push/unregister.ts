import type { NextApiRequest, NextApiResponse } from 'next';
import { getSessionUser } from '@/lib/auth-utils';
import { badRequest, methodNotAllowed, ok, unauthorized } from '@/lib/http';
import { parsePushUnregistration } from '@/lib/mobile-push-token';
import { prisma } from '@/lib/prisma';
import { withAudit } from '@/lib/with-audit';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return methodNotAllowed(res, ['POST']);
  }

  const sessionUser = await getSessionUser(req);
  if (!sessionUser) {
    return unauthorized(res);
  }

  const unregistration = parsePushUnregistration(req.body);
  if (!unregistration) {
    return badRequest(res);
  }

  await prisma.mobilePushToken.deleteMany({ where: { token: unregistration.token, userId: sessionUser.id } });

  return ok(res, { ok: true });
}

export default withAudit(handler);
