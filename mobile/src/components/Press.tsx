import { type ReactNode, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { CSS_EASE_OUT } from '@/theme';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Стиль видимой части */
  style?: StyleProp<ViewStyle>;
  /** Стиль внешней зоны нажатия: flex, отступы */
  outer?: StyleProp<ViewStyle>;
};

export function Press({ children, style, outer, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      pressRetentionOffset={16}
      {...rest}
      style={outer}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <Animated.View style={[styles.base, transition, style, pressed && styles.pressed]}>{children}</Animated.View>
    </Pressable>
  );
}

// Типы React Native не знают о CSS-переходах Reanimated
const transition = {
  transitionProperty: 'transform',
  transitionDuration: '120ms',
  transitionTimingFunction: CSS_EASE_OUT,
} as unknown as ViewStyle;

const styles = StyleSheet.create({
  base: { transform: [{ scale: 1 }] },
  pressed: { transform: [{ scale: 0.97 }] },
});
