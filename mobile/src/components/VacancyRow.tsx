import { router } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { FORMATS } from '@/data/dictionaries';
import type { Vacancy } from '@/data/types';
import { salaryRange } from '@/lib/format';
import { useCompany } from '@/store';
import { color, space } from '@/theme';

import { CompanyMark } from './CompanyMark';
import { Press } from './Press';
import { Txt } from './Txt';

/** Строка списка на чёрной шторке */
export const VacancyRow = memo(function VacancyRow({ vacancy }: { vacancy: Vacancy }) {
  const company = useCompany(vacancy.companyId);
  return (
    <Press
      outer={styles.outer}
      style={styles.row}
      accessibilityHint="Открыть вакансию"
      onPress={() => router.push({ pathname: '/vacancy/[id]', params: { id: vacancy.id } })}
    >
      <CompanyMark company={company} />
      <View style={styles.body}>
        <Txt v="strong" c="white" numberOfLines={2}>{vacancy.title}</Txt>
        <Txt v="label" c="sky">{salaryRange(vacancy.from, vacancy.to)}</Txt>
        <Txt v="small" c="inkText" numberOfLines={1}>
          {company?.name}, {vacancy.format === 'remote' ? FORMATS.remote.toLowerCase() : vacancy.city}
        </Txt>
      </View>
    </Press>
  );
});

const styles = StyleSheet.create({
  outer: { backgroundColor: color.ink },
  row: { flexDirection: 'row', gap: space.l, paddingHorizontal: space.gutter, paddingVertical: space.m, alignItems: 'center' },
  body: { flex: 1, gap: 2 },
});
