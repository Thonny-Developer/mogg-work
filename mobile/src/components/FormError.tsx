import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { Txt } from './Txt';

/** Ошибка запроса рядом с кнопкой, которая его отправила */
export function FormError({ text, dark }: { text?: string; dark?: boolean }) {
  if (!text) return null;
  const c = dark ? 'coral' : 'error';
  return (
    <View style={styles.row} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Icon name="alert-circle" size={18} c={c} />
      <Txt v="label" c={c} style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 8 } });
