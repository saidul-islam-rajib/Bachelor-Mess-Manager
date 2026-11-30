import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NotificationsScreen as SharedNotificationsScreen } from './NotificationsScreen.tsx';

export function NotificationsScreen() {
  return (
    <>
      <StatusBar style="dark" />
      <SharedNotificationsScreen />
    </>
  );
}
