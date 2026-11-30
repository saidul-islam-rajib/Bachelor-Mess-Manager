import { AndroidImportance, setNotificationChannelAsync } from 'expo-notifications';
import { en } from '@/core/i18n/en';

export async function ensureChannel(): Promise<void> {
  await setNotificationChannelAsync('default', {
    name: en.push.channel,
    importance: AndroidImportance.DEFAULT,
  });
}
