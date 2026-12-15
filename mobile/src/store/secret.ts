import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { User } from '@/data/types';

// Токен лежит в Keychain и Keystore. В браузере их нет, он нужен только для отладки.
const KEY = 'mogg-work-session';
const web = Platform.OS === 'web';

export type Session = { token: string; user: User };

export async function readSession(): Promise<Session | null> {
  try {
    const raw = await (web ? AsyncStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export async function writeSession(session: Session | null): Promise<void> {
  if (!session) return web ? AsyncStorage.removeItem(KEY) : SecureStore.deleteItemAsync(KEY);
  const raw = JSON.stringify(session);
  return web ? AsyncStorage.setItem(KEY, raw) : SecureStore.setItemAsync(KEY, raw);
}
