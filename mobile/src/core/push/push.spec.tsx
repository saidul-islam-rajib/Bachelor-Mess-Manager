import React from 'react';
import { Platform, Text } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { storage } from '@/core/storage';
import { AuthProvider, useAuth } from '@/core/providers/auth';
import { registerForPush, PUSH_TOKEN_KEY } from './index';
import { routeForLink } from './link';

const calls: string[] = [];

jest.mock('@/core/api/client', () => ({
  ...jest.requireActual('@/core/api/client'),
  request: jest.fn(async (path: string) => {
    calls.push(path);
    return { ok: true };
  }),
  loadSavedServer: jest.fn(async () => {}),
}));

const setEnv = (os: 'ios' | 'android', projectId: string | undefined, env = 'standalone') => {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  (Constants as unknown as { expoConfig: unknown }).expoConfig = { extra: { eas: { projectId } } };
  (Constants as unknown as { executionEnvironment: string }).executionEnvironment = env;
};

beforeEach(() => {
  calls.length = 0;
  jest.clearAllMocks();
});

describe('registerForPush', () => {
  it('skips quietly without a projectId', async () => {
    setEnv('ios', undefined);
    expect(await registerForPush()).toBeNull();
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('skips on Android inside Expo Go', async () => {
    setEnv('android', 'p-1', 'storeClient');
    expect(await registerForPush()).toBeNull();
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('skips when permission is refused', async () => {
    setEnv('ios', 'p-1');
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, canAskAgain: true });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, canAskAgain: false });
    expect(await registerForPush()).toBeNull();
    expect(calls).toEqual([]);
  });

  it('registers the token on iOS and keeps it for sign out', async () => {
    setEnv('ios', 'p-1', 'storeClient');
    expect(await registerForPush()).toBe('ExponentPushToken[abc]');
    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'p-1' });
    expect(calls).toEqual(['/api/mobile/v1/push/register']);
    expect(await storage.get(PUSH_TOKEN_KEY)).toBe('ExponentPushToken[abc]');
  });
});

describe('sign out', () => {
  it('unregisters the token before the auth logout', async () => {
    setEnv('ios', 'p-1');
    await storage.set(PUSH_TOKEN_KEY, 'ExponentPushToken[abc]');
    function Out() {
      const { signOut } = useAuth();
      return <Text onPress={() => void signOut()}>out</Text>;
    }
    await render(
      <AuthProvider>
        <Out />
      </AuthProvider>,
    );
    await fireEvent.press(await screen.findByText('out'));
    await waitFor(() => expect(calls.length).toBe(2));
    expect(calls).toEqual(['/api/mobile/v1/push/unregister', '/api/mobile/v1/auth/logout']);
    expect(await storage.get(PUSH_TOKEN_KEY)).toBeNull();
  });
});

describe('routeForLink', () => {
  it('maps web paths to tabs and falls back to the list', () => {
    expect(routeForLink('/meals?day=1')).toBe('/(app)/meals');
    expect(routeForLink('https://x.test/bills/3')).toBe('/(app)/money');
    expect(routeForLink('/unknown')).toBe('/(app)/notifications');
    expect(routeForLink(undefined)).toBe('/(app)/notifications');
  });
});
