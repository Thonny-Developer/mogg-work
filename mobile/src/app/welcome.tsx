import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillButton } from '@/components/Buttons';
import { CompanyMark } from '@/components/CompanyMark';
import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { salaryRange } from '@/lib/format';
import { useStore } from '@/store';
import { color, EASE_OUT, font, radius, space } from '@/theme';

// Пример для первого экрана: он открывается раньше, чем придёт ответ сервера
const SAMPLE = { title: 'Фронтенд-разработчик', pay: salaryRange(900, 1400), stack: 'React, TypeScript' };
const SAMPLE_COMPANY = { color: color.mint, mark: 4 };

export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const finish = useStore((s) => s.finishOnboarding);
  const reduced = useReducedMotion();

  const word = useSharedValue(reduced ? 1 : 0);
  const card = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    word.set(withTiming(1, { duration: 700, easing: EASE_OUT }));
    card.set(withDelay(220, withTiming(1, { duration: 520, easing: EASE_OUT })));
  }, [word, card]);

  const wordStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - word.get()) * width * 0.35 }] }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: card.get(),
    transform: [{ translateY: (1 - card.get()) * 28 }, { scale: 0.96 + card.get() * 0.04 }],
  }));
  const tagStyle = useAnimatedStyle(() => ({
    opacity: card.get(),
    transform: [{ translateY: (1 - card.get()) * -20 }],
  }));

  const stageTop = top + (height - top) * 0.14;
  const size = Math.min((width - space.gutter * 2) / 2.65, height * 0.22, 260);
  const wordTop = stageTop + 126;
  // На коротких экранах под названием нет места для подписи
  const roomy = height - (wordTop + size * 2) > 260;

  return (
    <View style={styles.screen}>
      <Animated.View
        accessible
        accessibilityRole="header"
        accessibilityLabel="Mogg Work"
        style={[styles.word, { top: wordTop, left: space.gutter - size * 0.07 }, wordStyle]}
      >
        <Txt
          allowFontScaling={false}
          style={{ fontFamily: font.heavy, fontSize: size, lineHeight: size * 0.92, letterSpacing: -size * 0.04 }}
        >
          {'Mogg\nWork'}
        </Txt>
      </Animated.View>

      <Animated.View style={[styles.card, { top: stageTop }, cardStyle]}>
        <CompanyMark company={SAMPLE_COMPANY} size={48} onSky />
        <View style={styles.cardText}>
          <Txt v="strong" c="white">{SAMPLE.title}</Txt>
          <Txt v="strong" c="sky">{SAMPLE.pay}</Txt>
        </View>
      </Animated.View>

      {roomy && <Animated.View style={[styles.tag, { top: wordTop + size * 2 }, tagStyle]}>
        <Icon name="checkmark" size={18} c="sky" />
        <Txt v="label" c="white">{SAMPLE.stack}</Txt>
      </Animated.View>}

      <View style={[styles.footer, { paddingBottom: Math.max(bottom, space.l) + space.s }]}>
        <Txt v="title">Работа по вашему стеку и зарплате</Txt>
        <PillButton label="Начать" icon="arrow-forward" onPress={finish} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.sky, overflow: 'hidden' },
  word: { position: 'absolute' },
  card: {
    position: 'absolute', right: space.gutter, width: 216, padding: space.l, gap: space.l, borderRadius: radius.card,
    backgroundColor: 'rgba(48,78,84,0.95)', zIndex: 1,
  },
  cardText: { gap: 4 },
  tag: {
    position: 'absolute', right: space.gutter, flexDirection: 'row', alignItems: 'center', gap: space.s, zIndex: 1,
    backgroundColor: 'rgb(48,78,84)', borderRadius: radius.pill, paddingHorizontal: space.l, minHeight: 44,
  },
  footer: { marginTop: 'auto', paddingHorizontal: space.gutter, gap: space.xl },
});
