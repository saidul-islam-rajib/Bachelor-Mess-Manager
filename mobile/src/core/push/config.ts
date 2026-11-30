import Constants from 'expo-constants';
import { Platform } from 'react-native';

type PushExtra = { eas?: { projectId?: string } };

export const getProjectId = (): string | null => {
  const extra = (Constants.expoConfig?.extra ?? {}) as PushExtra;
  const id = extra.eas?.projectId;
  return id ? id : null;
};

export const isExpoGo = () => Constants.executionEnvironment === 'storeClient';

export const pushAvailable = () => {
  if (!getProjectId()) return false;
  if (Platform.OS === 'ios') return true;
  return Platform.OS === 'android' && !isExpoGo();
};
