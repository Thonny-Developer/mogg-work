import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoundButton } from '@/components/Buttons';
import { CompanyMark } from '@/components/CompanyMark';
import { Empty } from '@/components/Empty';
import { goBack, NotFound } from '@/components/NotFound';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { VacancyRow } from '@/components/VacancyRow';
import { vacanciesWord } from '@/lib/format';
import { useCompany, useVacancies } from '@/store';
import { color, radius, space } from '@/theme';

export default function CompanyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bottom } = useSafeAreaInsets();
  const company = useCompany(id);
  const vacancies = useVacancies();
  const open = useMemo(() => vacancies.filter((v) => v.companyId === id), [vacancies, id]);

  if (!company) return <NotFound title="Компания не найдена" text="Возможно, её профиль удалён." />;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + space.xxl }}>
        <SkyTop>
          <View style={styles.pad}>
            <RoundButton icon="arrow-back" label="Назад" onPress={goBack} />
            <View style={styles.head}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt v="title" accessibilityRole="header">{company.name}</Txt>
                <Txt v="strong" c="skyText">{company.field}</Txt>
              </View>
              <CompanyMark company={company} size={76} onSky />
            </View>
            {!!company.about && <Txt style={styles.about}>{company.about}</Txt>}
            <View style={styles.facts}>
              {!!company.people && <Fact value={company.people} label="человек" />}
              {!!company.founded && <Fact value={company.founded} label="основана" />}
              {!!company.city && <Fact value={company.city} label="офис" />}
            </View>
          </View>
        </SkyTop>
        <SheetEdge />
        {open.length ? (
          <>
            <Txt v="heading" c="white" accessibilityRole="header" style={styles.listHead}>
              {open.length} {vacanciesWord(open.length)}
            </Txt>
            {open.map((v) => <VacancyRow key={v.id} vacancy={v} />)}
          </>
        ) : (
          <Empty title="Открытых вакансий нет" text="Загляните позже или поищите похожие в поиске." />
        )}
      </ScrollView>
    </Screen>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt v="heading" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
      <Txt v="small" c="skyText">{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter, alignItems: 'flex-start' },
  head: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-start', gap: space.l, marginTop: space.xl },
  about: { marginTop: space.l },
  facts: { flexDirection: 'row', gap: space.s, marginTop: space.xl, alignSelf: 'stretch' },
  fact: {
    flex: 1, minHeight: 104, padding: space.m, borderRadius: radius.card, backgroundColor: color.white, justifyContent: 'space-between',
  },
  listHead: { paddingHorizontal: space.gutter, paddingBottom: space.xs },
});
