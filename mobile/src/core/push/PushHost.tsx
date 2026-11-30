import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/providers/auth';
import { NOTIFICATIONS_KEY } from '@/features/notifications/api';
import { pushAvailable } from './config';
import { registerForPush } from './index';
import { routeForLink } from './link';

if (pushAvailable()) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export function PushHost() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId) void registerForPush();
  }, [userId]);

  const lastResponse = Notifications.useLastNotificationResponse();
  const responseId = lastResponse?.notification.request.identifier ?? null;

  useEffect(() => {
    if (!userId || !lastResponse || !pushAvailable()) return;
    const data = lastResponse.notification.request.content.data as { link?: unknown } | undefined;
    void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    router.push(routeForLink(data?.link));
  }, [userId, responseId, lastResponse, queryClient, router]);

  useEffect(() => {
    if (!userId || !pushAvailable()) return;
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    });
    return () => received.remove();
  }, [userId, router, queryClient]);

  return null;
}
