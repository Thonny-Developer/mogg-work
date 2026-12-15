import { Text, type TextProps, type TextStyle } from 'react-native';

import { color, font } from '@/theme';

const VARIANTS = {
  display: { fontFamily: font.heavy, fontSize: 52, lineHeight: 56, letterSpacing: -1.5 },
  number: { fontFamily: font.heavy, fontSize: 34, lineHeight: 40, letterSpacing: -0.9 },
  title: { fontFamily: font.heavy, fontSize: 30, lineHeight: 35, letterSpacing: -0.7 },
  heading: { fontFamily: font.heavy, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.medium, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

// Крупный текст и так читается, поэтому растёт меньше
const MAX_SCALE = { display: 1.2, number: 1.2, title: 1.3, heading: 1.4, strong: 1.8, body: 2, label: 1.6, small: 1.6 };

type Props = TextProps & { v?: keyof typeof VARIANTS; c?: keyof typeof color; center?: boolean };

export function Txt({ v = 'body', c = 'ink', center, style, ...rest }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE[v]}
      {...rest}
      style={[VARIANTS[v], { color: color[c] }, center && { textAlign: 'center' }, style]}
    />
  );
}
