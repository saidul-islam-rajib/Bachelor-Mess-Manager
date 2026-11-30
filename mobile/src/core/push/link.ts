import type { Href } from 'expo-router';

const SEGMENT_ROUTES: Record<string, Href> = {
  dashboard: '/(app)/home',
  meals: '/(app)/meals',
  bazar: '/(app)/money',
  bills: '/(app)/money',
  payments: '/(app)/money',
  settlement: '/(app)/mess',
  members: '/(app)/mess',
  profile: '/(app)/profile',
  notifications: '/(app)/notifications',
};

export const FALLBACK_ROUTE: Href = '/(app)/notifications';

export function routeForLink(link: unknown): Href {
  if (typeof link !== 'string') return FALLBACK_ROUTE;
  const segment = link.replace(/^https?:\/\/[^/]+/i, '').split(/[/?#]/).find((part) => part.length > 0);
  return (segment && SEGMENT_ROUTES[segment.toLowerCase()]) || FALLBACK_ROUTE;
}
