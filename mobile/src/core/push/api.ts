import { z } from 'zod';
import { request } from '@/core/api/client';

const ok = z.object({ ok: z.boolean() });

export const registerToken = (token: string, platform: 'ios' | 'android') =>
  request('/api/mobile/v1/push/register', ok, { method: 'POST', body: { token, platform } });

export const unregisterToken = (token: string) =>
  request('/api/mobile/v1/push/unregister', ok, { method: 'POST', body: { token } });
