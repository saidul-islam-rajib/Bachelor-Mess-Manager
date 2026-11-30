import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { storage } from '@/core/storage';
import { logError } from '@/core/log';
import { ensureChannel } from './channel';
import { getProjectId, pushAvailable } from './config';
import { registerToken, unregisterToken } from './api';

export const PUSH_TOKEN_KEY = 'push.token';

export async function registerForPush(): Promise<string | null> {
  if (!pushAvailable()) return null;
  const projectId = getProjectId();
  if (!projectId) return null;
  try {
    await ensureChannel();
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return null;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await registerToken(data, Platform.OS === 'ios' ? 'ios' : 'android');
    await storage.set(PUSH_TOKEN_KEY, data);
    return data;
  } catch (error) {
    logError('push.register', error);
    return null;
  }
}

export async function unregisterPush(): Promise<void> {
  try {
    const token = await storage.get(PUSH_TOKEN_KEY);
    if (!token) return;
    try {
      await unregisterToken(token);
    } finally {
      await storage.remove(PUSH_TOKEN_KEY);
    }
  } catch (error) {
    logError('push.unregister', error);
  }
}
