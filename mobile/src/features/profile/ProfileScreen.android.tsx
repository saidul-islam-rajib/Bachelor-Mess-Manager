import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { ProfileScreen as SharedProfileScreen } from './ProfileScreen.tsx';

export function ProfileScreen() {
  return (
    <>
      <StatusBar style="dark" />
      <SharedProfileScreen />
    </>
  );
}
