import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, space } from '@/theme';

import { PillButton } from './Buttons';
import { Txt } from './Txt';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function NotFound({ title, text }: { title: string; text: string }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.box, { paddingTop: top + 72 }]}>
      <Txt v="title">{title}</Txt>
      <Txt>{text}</Txt>
      <PillButton label="Вернуться" icon="arrow-back" onPress={goBack} outer={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, backgroundColor: color.sky, paddingHorizontal: space.gutter, gap: space.m },
  button: { marginTop: space.l },
});
