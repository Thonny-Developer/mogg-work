import { router } from 'expo-router';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { FORMATS } from '@/data/dictionaries';
import type { VacancyBrief } from '@/data/types';
import { salaryRange } from '@/lib/format';
import { color, space } from '@/theme';

import { CompanyMark } from './CompanyMark';
import { Press } from './Press';
import { Txt } from './Txt';

type Props = {
  vacancy: VacancyBrief;
  /** Вместо компании и города */
  extra?: ReactNode;
  /** Вместо перехода на страницу вакансии */
  onPress?: (id: string) => void;
};

/** Строка списка на чёрной шторке */
export const VacancyRow = memo(function VacancyRow({ vacancy, extra, onPress }: Props) {
  const { company } = vacancy;
  return (
    <Press
      outer={styles.outer}
      style={styles.row}
      accessibilityHint="Открыть вакансию"
      onPress={() => onPress ? onPress(vacancy.id) : router.push({ pathname: '/vacancy/[id]', params: { id: vacancy.id } })}
    >
      <CompanyMark company={company} />
      <View style={styles.body}>
        <Txt v="strong" c="white" numberOfLines={2}>{vacancy.title}</Txt>
        <Txt v="label" c="sky">{salaryRange(vacancy.from, vacancy.to)}</Txt>
        {extra ?? (
          <Txt v="small" c="inkText" numberOfLines={1}>
            {company.name}, {vacancy.format === 'remote' ? FORMATS.remote.toLowerCase() : vacancy.city}
          </Txt>
        )}
      </View>
    </Press>
  );
});

const styles = StyleSheet.create({
  outer: { backgroundColor: color.ink },
  row: { flexDirection: 'row', gap: space.l, paddingHorizontal: space.gutter, paddingVertical: space.m, alignItems: 'center' },
  body: { flex: 1, gap: 2 },
});
