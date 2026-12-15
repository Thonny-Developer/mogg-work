import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useFresh, useVacancies } from '@/api/hooks';
import { PillButton, TextButton } from '@/components/Buttons';
import { Icon } from '@/components/Icon';
import { ListState, usePull } from '@/components/ListState';
import { Press } from '@/components/Press';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { VacancyRow } from '@/components/VacancyRow';
import { STACKS } from '@/data/dictionaries';
import type { VacancyBrief } from '@/data/types';
import { groupDigits, initials, vacanciesWord } from '@/lib/format';
import { matchCount, sortByMatch } from '@/lib/search';
import { resumeProgress, useStore } from '@/store';
import { useFilters } from '@/store/filters';
import { color, radius, space, TAB_BAR_SPACE } from '@/theme';

const SHOWN = 6;

/** Стеки по числу вакансий, свои навыки впереди */
function demand(vacancies: VacancyBrief[], skills: string[]) {
  return STACKS.map((name) => {
    const list = vacancies.filter((v) => v.stack.includes(name));
    const top = list.reduce((max, v) => Math.max(max, v.to), 0);
    return { name, count: list.length, top, mine: skills.includes(name) };
  })
    .filter((s) => s.count)
    .sort((a, b) => Number(b.mine) - Number(a.mine) || b.count - a.count)
    .slice(0, 8);
}

export default function Home() {
  const query = useVacancies();
  useFresh(query);
  const pull = usePull(query.refetch);
  const vacancies = query.items;
  const loaded = query.data !== undefined;
  const resume = useStore((s) => s.resume);
  const showStack = useFilters((s) => s.showStack);
  const { skills } = resume;

  const matched = useMemo(() => vacancies.filter((v) => matchCount(v, skills)), [vacancies, skills]);
  const list = useMemo(
    () => sortByMatch(matched.length ? matched : vacancies, skills).slice(0, SHOWN),
    [matched, vacancies, skills],
  );
  const cards = useMemo(() => demand(vacancies, skills), [vacancies, skills]);
  const personal = skills.length > 0;
  const count = personal ? matched.length : vacancies.length;

  return (
    <Screen>
      <ScrollView refreshControl={pull} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 24 }}>
        <SkyTop>
          <View style={styles.head}>
            <View style={{ flex: 1 }} accessible accessibilityRole="header">
              <Txt v="display">
                {loaded ? count : 'Вакансии'}
                {loaded && personal && <Txt v="display" c="skyText"> из {vacancies.length}</Txt>}
              </Txt>
              <Txt v="strong">
                {!loaded
                  ? 'в разработке, данных и дизайне'
                  : personal
                    ? 'вакансий по вашему стеку'
                    : `${vacanciesWord(count)} в разработке, данных и дизайне`}
              </Txt>
            </View>
            <Press accessibilityLabel="Моё резюме" style={styles.avatar} onPress={() => router.navigate('/resume')}>
              {resume.name.trim() ? (
                <Txt v="strong" c="white" maxFontSizeMultiplier={1}>{initials(resume.name)}</Txt>
              ) : (
                <Icon name="person" size={22} c="white" />
              )}
            </Press>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
            {!loaded && [0, 1, 2].map((i) => <View key={i} style={styles.card} />)}
            {cards.map((s) => (
              <Press
                key={s.name}
                style={styles.card}
                accessibilityLabel={`${s.name}: ${s.count} ${vacanciesWord(s.count)}, до ${s.top} тысяч тенге`}
                onPress={() => {
                  showStack(s.name);
                  router.navigate('/search');
                }}
              >
                <View>
                  <Txt v="strong" numberOfLines={1}>{s.name}</Txt>
                  <Txt v="small" c="skyText">{s.count} {vacanciesWord(s.count)}</Txt>
                </View>
                <View>
                  <Txt v="small" c="skyText">до</Txt>
                  <Txt v="heading" numberOfLines={1}>{groupDigits(s.top)} тыс.</Txt>
                </View>
              </Press>
            ))}
          </ScrollView>

          <View style={styles.actions}>
            <PillButton label="Найти" icon="arrow-forward" outer={styles.flex} onPress={() => router.navigate('/search')} />
            <PillButton
              label="Резюме" hint={`Заполнено на ${resumeProgress(resume)}%`} icon="create" outer={styles.flex} onPress={() => router.navigate('/resume')}
            />
          </View>
        </SkyTop>

        <SheetEdge />
        <View style={styles.listHead}>
          <Txt v="heading" c="white" accessibilityRole="header">
            {matched.length ? 'Подходят вам' : 'Новые вакансии'}
          </Txt>
          <TextButton label="Все" c="sky" onPress={() => router.navigate('/search')} />
        </View>
        {loaded && !personal && (
          <Txt v="small" c="inkText" style={styles.note}>Отметьте навыки в резюме, и здесь останутся подходящие.</Txt>
        )}
        <ListState query={query} />
        {list.map((v) => <VacancyRow key={v.id} vacancy={v} />)}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', paddingHorizontal: space.gutter, gap: space.l, alignItems: 'flex-start' },
  avatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  cards: { paddingHorizontal: space.gutter, gap: space.s, paddingTop: space.xl, paddingBottom: space.l },
  card: {
    width: 136, minHeight: 136, padding: 14, borderRadius: radius.card, backgroundColor: color.skyDeep, justifyContent: 'space-between',
  },
  actions: { flexDirection: 'row', gap: space.s, paddingHorizontal: space.gutter },
  listHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.gutter, paddingBottom: 4,
  },
  note: { paddingHorizontal: space.gutter, paddingBottom: space.s },
});
