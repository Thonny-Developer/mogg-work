import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { color, radius, space } from '@/theme';

import { Icon } from './Icon';
import { Press } from './Press';
import { Txt } from './Txt';

type Props = { label: string; selected: boolean; onToggle: (label: string) => void; single?: boolean };

export const Chip = memo(function Chip({ label, selected, onToggle, single }: Props) {
  return (
    <Press
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: selected }}
      hitSlop={2}
      style={[styles.chip, selected && styles.on]}
      onPress={() => {
        Haptics.selectionAsync();
        onToggle(label);
      }}
    >
      <Txt v="label" c={selected ? 'white' : 'ink'}>{label}</Txt>
    </Press>
  );
});

/** Не нажимается: навык вакансии, с галочкой, если он есть в резюме */
export function SkillTag({ label, matched }: { label: string; matched: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={matched ? `${label}, есть в вашем резюме` : label}
      style={[styles.tag, matched && styles.on]}
    >
      {matched && <Icon name="checkmark" size={16} c="sky" />}
      <Txt v="label" c={matched ? 'white' : 'ink'}>{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 42, paddingHorizontal: space.l, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: color.skyDeep,
  },
  tag: {
    minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: color.skyDeep,
  },
  on: { backgroundColor: color.ink },
});
