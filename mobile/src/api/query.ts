import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { ApiFail } from './http';

const DAY = 86_400_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: DAY,
      // Ответ «нельзя» или «нет такого» повтор не исправит
      retry: (count, e) => count < 2 && !(e instanceof ApiFail && e.status >= 400 && e.status < 500),
    },
  },
});

/** Последние данные лежат на диске: приложение открывается сразу и без сети */
export const persistOptions = {
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'mogg-work-cache', throttleTime: 1000 }),
  maxAge: DAY,
  buster: '1',
};

// Вернулись в приложение: статусы откликов могли измениться
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}
