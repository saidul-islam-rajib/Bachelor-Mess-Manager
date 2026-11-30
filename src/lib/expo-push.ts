import { prisma } from '@/lib/prisma';
import { pushConfig } from '@/config';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK_SIZE = 100;

export type ExpoPushPayload = {
  title: string;
  body: string;
  data: { link: string; type: string; groupId: string | null };
};

type ExpoTicket = { status?: string; details?: { error?: string } };

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

export async function sendExpoPushToUsers(userIds: string[], payload: ExpoPushPayload): Promise<void> {
  try {
    const targets = [...new Set(userIds.filter(Boolean))];
    if (targets.length === 0) return;

    const rows = await prisma.mobilePushToken.findMany({
      where: { userId: { in: targets } },
      select: { id: true, token: true }
    });
    if (rows.length === 0) return;

    const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (pushConfig.expoAccessToken) headers.Authorization = `Bearer ${pushConfig.expoAccessToken}`;

    await Promise.allSettled(
      chunk(rows, CHUNK_SIZE).map(async (batch) => {
        try {
          const response = await fetch(EXPO_PUSH_URL, {
            method: 'POST',
            headers,
            body: JSON.stringify(
              batch.map((row) => ({
                to: row.token,
                title: payload.title,
                body: payload.body,
                data: payload.data,
                sound: 'default'
              }))
            )
          });
          const json = (await response.json()) as { data?: ExpoTicket[] };
          const tickets = Array.isArray(json?.data) ? json.data : [];
          const dead = batch
            .filter((_, index) => tickets[index]?.status === 'error' && tickets[index]?.details?.error === 'DeviceNotRegistered')
            .map((row) => row.id);
          if (dead.length > 0) await prisma.mobilePushToken.deleteMany({ where: { id: { in: dead } } });
        } catch {
          return;
        }
      })
    );
  } catch {
    return;
  }
}
