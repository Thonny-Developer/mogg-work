import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, radius, space } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Txt } from './Txt';

const ITEMS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Главная', icon: 'home' },
  applications: { label: 'Отклики', icon: 'paper-plane' },
  resume: { label: 'Резюме', icon: 'document-text' },
  employer: { label: 'Найм', icon: 'briefcase' },
  search: { label: 'Поиск', icon: 'search' },
};

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const typing = useKeyboardState((s) => s.isVisible);
  if (typing) return null;

  const tab = (name: string, round?: boolean) => {
    const index = state.routes.findIndex((r) => r.name === name);
    const route = state.routes[index];
    if (!route) return null;
    const active = state.index === index;
    const { label, icon } = ITEMS[name];
    return (
      <Press
        key={name}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        outer={round ? undefined : styles.flex}
        style={[round ? styles.round : styles.item, active && styles.active]}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !e.defaultPrevented) navigateToTab(route.key);
        }}
      >
        <Icon name={icon} size={round ? 24 : 20} c="white" />
        {!round && (
          <Txt v="small" c="white" style={styles.label} maxFontSizeMultiplier={1.2} numberOfLines={1}>{label}</Txt>
        )}
      </Press>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(bottom, space.m) }]}>
      <View style={styles.bar}>{['index', 'applications', 'resume', 'employer'].map((n) => tab(n))}</View>
      {tab('search', true)}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: {
    position: 'absolute', left: 0, right: 0, marginHorizontal: space.m, flexDirection: 'row', gap: space.s,
    maxWidth: 480, alignSelf: 'center',
  },
  bar: { flex: 1, flexDirection: 'row', backgroundColor: color.raised, borderRadius: radius.pill, padding: 4 },
  item: { height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 2 },
  round: {
    width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: color.raised,
  },
  active: { backgroundColor: color.raisedHi },
  label: { fontFamily: 'Onest-SemiBold', fontSize: 12, lineHeight: 15 },
});
