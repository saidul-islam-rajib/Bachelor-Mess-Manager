export const MOBILE_PUSH_PLATFORMS = ['ios', 'android'] as const;

export type MobilePushPlatform = (typeof MOBILE_PUSH_PLATFORMS)[number];

const TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\[.+\]$/;

export function isExpoPushToken(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 200 && TOKEN_PATTERN.test(value);
}

export function parsePushRegistration(body: unknown): { token: string; platform: MobilePushPlatform } | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const { token, platform } = body as Record<string, unknown>;
  if (!isExpoPushToken(token)) {
    return null;
  }
  if (!(MOBILE_PUSH_PLATFORMS as readonly unknown[]).includes(platform)) {
    return null;
  }
  return { token, platform: platform as MobilePushPlatform };
}

export function parsePushUnregistration(body: unknown): { token: string } | null {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const { token } = body as Record<string, unknown>;
  return isExpoPushToken(token) ? { token } : null;
}
