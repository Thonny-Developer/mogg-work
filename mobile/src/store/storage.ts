import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

// Запись на диск откладывается: ввод в резюме не должен писать файл на каждую букву
const DELAY = 400;
let pending: { key: string; value: string } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function flush() {
  clearTimeout(timer);
  if (!pending) return;
  const { key, value } = pending;
  pending = null;
  AsyncStorage.setItem(key, value).catch((e) => console.warn('Не удалось сохранить данные', e));
}

AppState.addEventListener('change', (state) => {
  if (state !== 'active') flush();
});

export const debouncedStorage: StateStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => {
    pending = { key, value };
    clearTimeout(timer);
    timer = setTimeout(flush, DELAY);
  },
  removeItem: (key) => AsyncStorage.removeItem(key),
};
