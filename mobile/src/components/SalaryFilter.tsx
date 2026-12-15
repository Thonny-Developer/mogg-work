import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { groupDigits } from '@/lib/format';
import { SALARY_STEPS } from '@/lib/search';
import { color, space } from '@/theme';

import { Icon } from './Icon';
import { Txt } from './Txt';

const N = SALARY_STEPS.length;
const KNOB = 36;
const HEIGHT = 104;
const GAP = 4;

type Props = { bars: number[]; value: number; onChange: (min: number) => void };

/**
 * Гистограмма вакансий по зарплате, она же ползунок «от».
 * Палец двигает бегунок на UI-потоке, React узнаёт только о смене ступени.
 */
export function SalaryFilter({ bars, value, onChange }: Props) {
  const index = value ? SALARY_STEPS.indexOf(value) : 0;
  const [width, setWidth] = useState(0);
  const step = width / N;
  const max = Math.max(1, ...bars);

  const x = useSharedValue(0);
  const current = useSharedValue(index);
  const dragging = useSharedValue(false);

  const commit = (i: number) => {
    Haptics.selectionAsync();
    onChange(i === 0 ? 0 : SALARY_STEPS[i]);
  };

  const settle = (i: number) => {
    'worklet';
    x.set(withSpring(i * step, { duration: 300, dampingRatio: 1, reduceMotion: ReduceMotion.System }));
  };

  const moveTo = (px: number) => {
    'worklet';
    const i = Math.max(0, Math.min(N - 1, Math.floor(px / step)));
    if (i !== current.get()) {
      current.set(i);
      scheduleOnRN(commit, i);
    }
    return i;
  };

  // Сброс фильтров и изменения со скринридера приходят снаружи
  useEffect(() => {
    if (!step || dragging.get()) return;
    current.set(index);
    x.set(withSpring(index * step, { duration: 300, dampingRatio: 1, reduceMotion: ReduceMotion.System }));
  }, [index, step, x, current, dragging]);

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: () => {
      dragging.set(true);
    },
    onUpdate: (e) => {
      x.set(Math.max(0, Math.min((N - 1) * step, e.x - step / 2)));
      moveTo(e.x);
    },
    onFinalize: () => {
      if (!dragging.get()) return;
      dragging.set(false);
      settle(current.get());
    },
  });
  const tap = useTapGesture({
    onDeactivate: (e) => {
      settle(moveTo(e.x));
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() + step / 2 - KNOB / 2 }] }));
  const label = index ? `от ${groupDigits(SALARY_STEPS[index] * 1000)} ₸` : 'Любая зарплата';

  return (
    <View style={styles.wrap}>
      <Txt v="number" numberOfLines={1} adjustsFontSizeToFit>{label}</Txt>
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Зарплата от"
          accessibilityValue={{ text: label }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const next = index + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
            if (next >= 0 && next < N) commit(next);
          }}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={styles.area}
        >
          <View style={styles.bars}>
            {bars.map((n, i) => (
              <View key={SALARY_STEPS[i]} style={[styles.track, i < index && styles.off]}>
                <View style={[styles.bar, { height: n ? `${24 + (n / max) * 76}%` : 0 }, i < index && styles.barOff]} />
              </View>
            ))}
          </View>
          <View style={styles.rail} />
          <Animated.View style={[styles.knob, knob]}>
            <Icon name="code" size={18} c="white" />
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, gap: space.m },
  area: { height: HEIGHT + KNOB + 4 },
  bars: { height: HEIGHT, flexDirection: 'row', marginHorizontal: -GAP / 2 },
  track: {
    flex: 1, marginHorizontal: GAP / 2, borderRadius: 8, backgroundColor: color.whiteDim, justifyContent: 'flex-end', overflow: 'hidden',
  },
  off: { backgroundColor: color.skyDeep },
  bar: { borderRadius: 8, backgroundColor: color.white },
  barOff: { backgroundColor: '#7CC3CC' },
  rail: {
    position: 'absolute', left: 0, right: 0, bottom: KNOB / 2 - 2, height: 4, borderRadius: 2, backgroundColor: color.skyDeep,
  },
  knob: {
    position: 'absolute', left: 0, bottom: 0, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: color.ink,
    alignItems: 'center', justifyContent: 'center',
  },
});
