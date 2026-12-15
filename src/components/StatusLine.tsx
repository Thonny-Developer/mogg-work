import { StyleSheet, View } from 'react-native';

import { STATUSES } from '@/data/dictionaries';
import type { Status } from '@/data/types';
import { color } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

export const STATUS_LOOK: Record<Status, { icon: IconName; c: keyof typeof color }> = {
  sent: { icon: 'paper-plane', c: 'inkText' },
  viewed: { icon: 'eye', c: 'sky' },
  interview: { icon: 'chatbubbles', c: 'mint' },
  rejected: { icon: 'close-circle', c: 'coral' },
};

/** Статус на чёрном фоне: значок, слово и цвет */
export function StatusLine({ status, note }: { status: Status; note?: string }) {
  const { icon, c } = STATUS_LOOK[status];
  return (
    <View style={styles.row}>
      <Icon name={icon} size={16} c={c} />
      <Txt v="label" c={c}>{STATUSES[status]}</Txt>
      {note && <Txt v="small" c="inkText">{note}</Txt>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
});
