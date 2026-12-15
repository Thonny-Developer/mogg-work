import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { color, radius, space } from '@/theme';

import { Empty } from './Empty';

type Query = { data: unknown; error: Error | null; refetch: () => unknown };

/** Чёрная шторка, пока данных нет: заготовки строк или ошибка с повтором */
export function ListState({ query }: { query: Query }) {
  if (query.data !== undefined) return null;
  if (query.error) {
    return (
      <Empty
        title="Не удалось загрузить"
        text={query.error.message}
        action={{ label: 'Повторить', icon: 'refresh', onPress: () => query.refetch() }}
      />
    );
  }
  return (
    <View accessible accessibilityLabel="Загружаем" accessibilityState={{ busy: true }}>
      {[0.72, 0.5, 0.62, 0.44].map((w) => (
        <View key={w} style={styles.row}>
          <View style={styles.mark} />
          <View style={{ flex: 1, gap: space.s }}>
            <View style={[styles.line, { width: `${w * 100}%` }]} />
            <View style={[styles.line, { width: `${w * 60}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Раздел, для которого нужен аккаунт */
export function SignInFirst({ text }: { text: string }) {
  return <Empty title="Нужен вход" text={text} action={{ label: 'Войти', icon: 'log-in', onPress: () => router.push('/login') }} />;
}

/** Крутится только от жеста человека, фоновые обновления незаметны */
export function usePull(refetch: () => Promise<unknown>, enabled = true) {
  const [pulling, setPulling] = useState(false);
  return (
    <RefreshControl
      enabled={enabled}
      refreshing={pulling}
      tintColor={color.ink}
      colors={[color.ink]}
      progressViewOffset={space.xxl}
      onRefresh={() => {
        setPulling(true);
        refetch().finally(() => setPulling(false));
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.l, paddingHorizontal: space.gutter, paddingVertical: space.m, alignItems: 'center' },
  mark: { width: 52, height: 52, borderRadius: radius.field, backgroundColor: color.raised },
  line: { height: 14, borderRadius: 7, backgroundColor: color.raised },
});
