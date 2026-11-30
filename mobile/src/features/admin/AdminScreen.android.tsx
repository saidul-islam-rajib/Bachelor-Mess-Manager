import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { AdminScreen as SharedAdminScreen } from './AdminScreen.tsx';

export function AdminScreen() {
  return (
    <>
      <StatusBar style="dark" />
      <SharedAdminScreen />
    </>
  );
}
