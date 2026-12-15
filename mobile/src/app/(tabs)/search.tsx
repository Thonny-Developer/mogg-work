import { FlashList } from '@shopify/flash-list';
import { useDeferredValue, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { TextButton } from '@/components/Buttons';
import { Chip } from '@/components/Chip';
import { Empty } from '@/components/Empty';
import { Icon } from '@/components/Icon';
import { SalaryFilter } from '@/components/SalaryFilter';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { VacancyRow } from '@/components/VacancyRow';
import { STACKS } from '@/data/dictionaries';
import type { Vacancy } from '@/data/types';
import { vacanciesWord } from '@/lib/format';
import { filterBase, filterSalary, histogram, sortByMatch } from '@/lib/search';
import { useStore, useVacancies } from '@/store';
import { useFilters } from '@/store/filters';
import { color, font, radius, space, TAB_BAR_SPACE } from '@/theme';

const renderItem = ({ item }: { item: Vacancy }) => <VacancyRow vacancy={item} />;
const keyExtractor = (v: Vacancy) => v.id;

export default function Search() {
  const vacancies = useVacancies();
  const ownName = useStore((s) => s.ownCompany.name);
  const { query, stacks, minSalary, remote, setQuery, setMinSalary, toggleStack, toggleRemote, reset } = useFilters();

  // Ввод и ползунок отвечают сразу, список догоняет
  const slowQuery = useDeferredValue(query);
  const slowMin = useDeferredValue(minSalary);

  const base = useMemo(
    () => filterBase(vacancies, { query: slowQuery, stacks, remote }, ownName),
    [vacancies, slowQuery, stacks, remote, ownName],
  );
  const bars = useMemo(() => histogram(base), [base]);
  const results = useMemo(() => sortByMatch(filterSalary(base, slowMin), stacks), [base, slowMin, stacks]);
  const filtered = !!query || stacks.length > 0 || minSalary > 0 || remote;

  const header = (
    <View>
      <SkyTop>
        <View style={styles.search}>
          <Icon name="search" size={22} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Должность, компания, город"
            placeholderTextColor={color.skyText}
            accessibilityLabel="Поиск вакансий"
            selectionColor={color.ink}
            cursorColor={color.ink}
            maxFontSizeMultiplier={1.5}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.input}
          />
          {!!query && (
            <Pressable accessibilityRole="button" accessibilityLabel="Очистить поиск" hitSlop={12} onPress={() => setQuery('')}>
              <Icon name="close-circle" size={22} />
            </Pressable>
          )}
        </View>
        <SalaryFilter bars={bars} value={minSalary} onChange={setMinSalary} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          <Chip label="Удалённо" selected={remote} onToggle={toggleRemote} />
          {STACKS.map((s) => <Chip key={s} label={s} selected={stacks.includes(s)} onToggle={toggleStack} />)}
        </ScrollView>
      </SkyTop>
      <SheetEdge />
      <View style={styles.listHead}>
        <Txt v="heading" c="white" accessibilityLiveRegion="polite">{results.length} {vacanciesWord(results.length)}</Txt>
        {filtered && <TextButton label="Сбросить" c="sky" onPress={reset} />}
      </View>
    </View>
  );

  return (
    <Screen>
      <FlashList
        data={results}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Empty title="Ничего не нашлось" text="Снизьте зарплату или уберите часть фильтров." />
        }
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 24 }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    marginHorizontal: space.gutter, marginBottom: space.xl, minHeight: 56, borderRadius: radius.pill, paddingHorizontal: 18,
    flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.white,
  },
  input: { flex: 1, minHeight: 56, fontFamily: font.semibold, fontSize: 16, color: color.ink, outlineWidth: 0 },
  chips: { paddingHorizontal: space.gutter, paddingTop: space.l, gap: 6 },
  listHead: {
    minHeight: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.gutter,
    marginBottom: 4,
  },
});
