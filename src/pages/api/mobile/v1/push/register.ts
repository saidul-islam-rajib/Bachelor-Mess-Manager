import type { NextApiRequest, NextApiResponse } from 'next';
import { getSessionUser } from '@/lib/auth-utils';
import { badRequest, methodNotAllowed, ok, unauthorized } from '@/lib/http';
import { parsePushRegistration } from '@/lib/mobile-push-token';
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

  const registration = parsePushRegistration(req.body);
  if (!registration) {
    return badRequest(res);
  }

  const now = new Date();
  await prisma.mobilePushToken.upsert({
    where: { token: registration.token },
    create: { userId: sessionUser.id, token: registration.token, platform: registration.platform, lastSeenAt: now },
    update: { userId: sessionUser.id, platform: registration.platform, lastSeenAt: now }
  });

  return ok(res, { ok: true });
}

export default withAudit(handler);
