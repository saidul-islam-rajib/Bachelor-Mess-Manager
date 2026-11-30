import * as Notifications from 'expo-notifications';
import { en } from '@/core/i18n/en';
import { ensureChannel } from './channel.android';

describe('ensureChannel on Android', () => {
  it('creates the default channel with the string resource name', async () => {
    await ensureChannel();
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('default', {
      name: en.push.channel,
      importance: 3,
    });
  });
});
