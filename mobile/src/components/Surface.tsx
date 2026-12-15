import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { color, radius, space } from '@/theme';

/** Экран: чёрный фон и постоянная голубая полоса под строкой состояния */
export function Screen({ children, sky }: { children: ReactNode; sky?: boolean }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.screen, sky && { backgroundColor: color.sky }]}>
      {children}
      <View pointerEvents="none" style={[styles.status, { height: top }]} />
    </View>
  );
}

/** Голубое поле в начале прокрутки. Верхний запас закрывает чёрный фон при оттягивании на iOS. */
export function SkyTop({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.sky, { paddingTop: top + space.m }]}>
      <View style={styles.overscroll} />
      {children}
    </View>
  );
}

/** Верхний край чёрной шторки с выемкой */
export function SheetEdge() {
  return (
    <View style={styles.edgeWrap}>
      <View style={styles.edge}>
        <Svg width={112} height={12} viewBox="0 0 112 12" style={styles.notch}>
          <Path d="M0 0H112V1C90 1 78 12 56 12S22 1 0 1Z" fill={color.sky} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ink },
  status: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.sky },
  sky: { backgroundColor: color.sky, paddingBottom: space.xl },
  overscroll: { position: 'absolute', left: 0, right: 0, top: -800, height: 801, backgroundColor: color.sky },
  // Нахлёст в 1 px убирает просвет на стыке при дробной плотности экрана
  edgeWrap: { backgroundColor: color.sky, marginTop: -1, height: radius.sheet },
  edge: {
    height: radius.sheet + 1, backgroundColor: color.ink, alignItems: 'center',
    borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet,
  },
  notch: { marginTop: -1 },
});
