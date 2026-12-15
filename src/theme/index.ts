import { cubicBezier, Easing } from 'react-native-reanimated';

export const color = {
  sky: '#B2F7FE',
  skyDeep: '#9BE3EB',
  skyText: '#35636A',
  ink: '#000000',
  raised: '#1C2829',
  raisedHi: '#4A6468',
  inkText: '#93A7AA',
  white: '#FFFFFF',
  whiteDim: 'rgba(255,255,255,0.38)',
  mint: '#3FDFA0',
  coral: '#FF9A8B',
  error: '#A11B0B',
} as const;

export const font = { medium: 'Onest-Medium', semibold: 'Onest-SemiBold', heavy: 'Onest-ExtraBold' } as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, gutter: 20, xl: 24, xxl: 32 } as const;
export const radius = { field: 16, card: 20, sheet: 28, pill: 999 } as const;

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

/** Место под плавающую панель вкладок */
export const TAB_BAR_SPACE = 96;
