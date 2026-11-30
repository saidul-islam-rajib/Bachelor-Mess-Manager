import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/core/providers/auth';
import { GroupProvider } from '@/core/providers/group';
import { NotificationsScreen } from './NotificationsScreen.android';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

it('renders the shared notifications screen under a dark status bar', async () => {
  globalThis.fetch = jest.fn(() => new Promise(() => undefined)) as unknown as typeof fetch;
  const client = new QueryClient();
  await render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <GroupProvider>
          <NotificationsScreen />
        </GroupProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
  expect(screen.toJSON()).not.toBeNull();
});
