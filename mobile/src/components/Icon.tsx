import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { color } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Всегда декоративная: смысл передаёт подпись родительской кнопки */
export function Icon({ name, size = 20, c = 'ink' }: { name: IconName; size?: number; c?: keyof typeof color }) {
  return (
    <Ionicons name={name} size={size} color={color[c]} accessibilityElementsHidden importantForAccessibility="no" />
  );
}
