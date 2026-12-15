import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLegal } from '@/api/hooks';
import { RoundButton } from '@/components/Buttons';
import { ListState } from '@/components/ListState';
import { goBack } from '@/components/NotFound';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { color, space } from '@/theme';

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { bottom } = useSafeAreaInsets();
  const name = doc === 'terms' ? 'terms' : 'privacy';
  const query = useLegal(name);
  const { data } = query;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + space.xxl }}>
        <SkyTop>
          <View style={styles.head}>
            <View style={styles.close}><RoundButton icon="close" label="Закрыть" onPress={goBack} /></View>
            <Txt v="title" accessibilityRole="header">
              {name === 'terms' ? 'Пользовательское соглашение' : 'Политика конфиденциальности'}
            </Txt>
            {data && <Txt>{data.lead}</Txt>}
            {data && <Txt v="small" c="skyText">Редакция от {data.updated}</Txt>}
          </View>
        </SkyTop>
        <SheetEdge />
        <ListState query={query} />
        <View style={styles.body}>
          {data?.sections.map((s) => (
            <View key={s.title} style={styles.section}>
              <Txt v="heading" c="white" accessibilityRole="header">{s.title}</Txt>
              {s.points?.map((p) => (
                <View key={p} style={styles.point}>
                  <View style={styles.dot} />
                  <Txt c="white" style={styles.flex}>{p}</Txt>
                </View>
              ))}
              {s.text?.map((p) => <Txt key={p} c="white" selectable>{p}</Txt>)}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { paddingHorizontal: space.gutter, gap: space.m },
  close: { alignItems: 'flex-end' },
  body: { paddingHorizontal: space.gutter, gap: space.xxl },
  section: { gap: space.m },
  point: { flexDirection: 'row', gap: space.m },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.sky, marginTop: 8 },
});
