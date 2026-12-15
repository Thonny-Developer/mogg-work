import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCompany, useVacancies } from '@/api/hooks';
import { ApiFail } from '@/api/http';
import { RoundButton } from '@/components/Buttons';
import { CompanyMark } from '@/components/CompanyMark';
import { Empty } from '@/components/Empty';
import { ListState } from '@/components/ListState';
import { goBack, NotFound } from '@/components/NotFound';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { VacancyRow } from '@/components/VacancyRow';
import { vacanciesWord } from '@/lib/format';
import { color, radius, space } from '@/theme';

export default function CompanyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bottom } = useSafeAreaInsets();
  const companyQuery = useCompany(id);
  const query = useVacancies();
  const vacancies = query.items;
  // Название и знак есть уже в списке вакансий, остальное догрузится
  const brief = useMemo(() => vacancies.find((v) => v.company.id === id)?.company, [vacancies, id]);
  const company = companyQuery.data ?? (brief && { ...brief, about: '', people: '', founded: '' });
  const open = useMemo(() => vacancies.filter((v) => v.company.id === id), [vacancies, id]);

  if (companyQuery.error instanceof ApiFail && [400, 404].includes(companyQuery.error.status)) {
    return <NotFound title="Компания не найдена" text="Возможно, её профиль удалён." />;
  }
  if (!company) {
    return (
      <Screen>
        <SkyTop><View style={styles.pad}><RoundButton icon="arrow-back" label="Назад" onPress={goBack} /></View></SkyTop>
        <SheetEdge />
        <ListState query={companyQuery} />
      </Screen>
    );
  }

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
        ) : !query.data ? (
          <ListState query={query} />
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
