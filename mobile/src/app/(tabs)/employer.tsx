import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PillButton } from '@/components/Buttons';
import { Empty } from '@/components/Empty';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { VacancyRow } from '@/components/VacancyRow';
import { vacanciesWord } from '@/lib/format';
import { useStore } from '@/store';
import { space, TAB_BAR_SPACE } from '@/theme';

export default function Employer() {
  const own = useStore((s) => s.ownVacancies);
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 24 }}>
        <SkyTop>
          <View style={styles.pad}>
            <View accessible accessibilityRole="header">
              <Txt v="display">{own.length}</Txt>
              <Txt v="strong">{vacanciesWord(own.length)} у вас в публикации</Txt>
            </View>
            <PillButton label="Новая вакансия" icon="add" onPress={() => router.push('/employer/new')} />
          </View>
        </SkyTop>
        <SheetEdge />
        {own.length ? (
          <>
            <Txt v="heading" c="white" accessibilityRole="header" style={styles.head}>Опубликованы</Txt>
            {own.map((v) => <VacancyRow key={v.id} vacancy={v} />)}
          </>
        ) : (
          <Empty
            title="Вакансий пока нет"
            text="Укажите должность, вилку и стек. После публикации вакансия сразу появится в поиске."
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter, gap: space.xl },
  head: { paddingHorizontal: space.gutter, paddingBottom: 4 },
});
