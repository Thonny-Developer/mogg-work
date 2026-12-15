import type { StyleProp, ViewStyle } from 'react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { color, radius } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Txt } from './Txt';

const TONES = {
  ink: { bg: 'ink', text: 'white', disc: 'white', glyph: 'ink' },
  sky: { bg: 'sky', text: 'ink', disc: 'ink', glyph: 'white' },
  white: { bg: 'white', text: 'ink', disc: 'ink', glyph: 'white' },
} as const;

type PillProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
  tone?: keyof typeof TONES;
  outer?: StyleProp<ViewStyle>;
  hint?: string;
  /** Идёт запрос: вместо значка крутится индикатор, повторное нажатие не сработает */
  busy?: boolean;
};

/** Главная кнопка: подпись слева, круг со значком справа */
export function PillButton({ label, icon, onPress, tone = 'ink', outer, hint, busy }: PillProps) {
  const t = TONES[tone];
  return (
    <Press
      onPress={onPress}
      disabled={busy}
      outer={outer}
      style={[styles.pill, { backgroundColor: color[t.bg] }]}
      accessibilityHint={hint}
      accessibilityState={{ busy, disabled: busy }}
    >
      <Txt v="strong" c={t.text} style={styles.pillText} numberOfLines={2}>{label}</Txt>
      <View style={[styles.disc, { backgroundColor: color[t.disc] }]}>
        {busy ? <ActivityIndicator size="small" color={color[t.glyph]} /> : <Icon name={icon} c={t.glyph} />}
      </View>
    </Press>
  );
}

type RoundProps = { icon: IconName; label: string; onPress: () => void };

export function RoundButton({ icon, label, onPress }: RoundProps) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} hitSlop={4} style={styles.round}>
      <Icon name={icon} size={22} />
    </Press>
  );
}

type TextButtonProps = { label: string; onPress: () => void; c?: keyof typeof color };

export function TextButton({ label, onPress, c = 'ink' }: TextButtonProps) {
  return (
    <Press onPress={onPress} hitSlop={6} style={styles.text}>
      <Txt v="label" c={c} style={styles.underline}>{label}</Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 56, borderRadius: radius.pill, paddingLeft: 20, paddingRight: 6, paddingVertical: 6,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  pillText: { flex: 1 },
  disc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  round: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.skyDeep,
  },
  text: { minHeight: 36, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
