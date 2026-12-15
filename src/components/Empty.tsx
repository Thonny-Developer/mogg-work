import { StyleSheet, View } from 'react-native';

import { space } from '@/theme';

import { PillButton } from './Buttons';
import type { IconName } from './Icon';
import { Txt } from './Txt';

type Props = { title: string; text: string; action?: { label: string; icon: IconName; onPress: () => void } };

/** Пустой список на чёрной шторке */
export function Empty({ title, text, action }: Props) {
  return (
    <View style={styles.box}>
      <Txt v="heading" c="white">{title}</Txt>
      <Txt c="inkText">{text}</Txt>
      {action && <PillButton {...action} tone="sky" outer={styles.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: space.gutter, paddingVertical: space.l, gap: space.s },
  action: { marginTop: space.l },
});
