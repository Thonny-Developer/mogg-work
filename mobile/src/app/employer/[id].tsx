import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApplicants, useFresh, useSetStatus } from '@/api/hooks';
import { ApiFail } from '@/api/http';
import { PillButton, RoundButton, TextButton } from '@/components/Buttons';
import { Empty } from '@/components/Empty';
import { FormError } from '@/components/FormError';
import { Icon } from '@/components/Icon';
import { ListState, usePull } from '@/components/ListState';
import { goBack, NotFound } from '@/components/NotFound';
import { Press } from '@/components/Press';
import { ResumeSheet } from '@/components/ResumeSheet';
import { StatusLine } from '@/components/StatusLine';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import type { Applicant } from '@/data/types';
import { ago, groupDigits, initials, plural } from '@/lib/format';
import { color, radius, space } from '@/theme';

const APPEAR = FadeIn.duration(180);

export default function Applicants() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bottom } = useSafeAreaInsets();
  const query = useApplicants(id);
  useFresh(query);
  const pull = usePull(query.refetch);
  const [open, setOpen] = useState<string | null>(null);

  if (query.error instanceof ApiFail && [400, 404].includes(query.error.status)) {
    return <NotFound title="Вакансия не найдена" text="Среди ваших вакансий такой нет." />;
  }
  const people = query.data?.items ?? [];

  return (
    <Screen>
      <ScrollView
        refreshControl={pull}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottom + space.xxl }}
      >
        <SkyTop>
          <View style={styles.pad}>
            <RoundButton icon="arrow-back" label="Назад" onPress={goBack} />
            <View style={styles.title} accessible accessibilityRole="header">
              <Txt v="display">{query.data ? people.length : 'Отклики'}</Txt>
              <Txt v="strong">
                {query.data && `${plural(people.length, 'отклик', 'отклика', 'откликов')}: ${query.data.vacancy.title}`}
              </Txt>
            </View>
            <TextButton label="Открыть вакансию" onPress={() => router.push({ pathname: '/vacancy/[id]', params: { id } })} />
          </View>
        </SkyTop>
        <SheetEdge />
        <ListState query={query} />
        {query.data && !people.length && (
          <Empty title="Пока никто не откликнулся" text="Вакансия уже видна в поиске. Новые отклики появятся здесь." />
        )}
        {people.map((a) => (
          <Person key={a.id} vacancyId={id} item={a} open={open === a.id} onToggle={() => setOpen(open === a.id ? null : a.id)} />
        ))}
      </ScrollView>
    </Screen>
  );
}

type PersonProps = { vacancyId: string; item: Applicant; open: boolean; onToggle: () => void };

function Person({ vacancyId, item, open, onToggle }: PersonProps) {
  const set = useSetStatus(vacancyId);
  const { resume, status } = item;
  const pay = resume.salary ? `от ${groupDigits(Number(resume.salary))} тыс. ₸` : '';

  const toggle = () => {
    // Человек узнает, что его резюме открыли
    if (!open && status === 'sent') set.mutate({ id: item.id, status: 'viewed' });
    onToggle();
  };
  const decide = (next: 'interview' | 'rejected') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    set.mutate({ id: item.id, status: next });
  };

  return (
    <View>
      <Press
        style={styles.row}
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? 'Свернуть резюме' : 'Открыть резюме'}
        onPress={toggle}
      >
        <View style={styles.face}>
          <Txt v="strong" c="sky" maxFontSizeMultiplier={1}>{initials(resume.name)}</Txt>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="strong" c="white" numberOfLines={1}>{resume.name}</Txt>
          <Txt v="small" c="inkText" numberOfLines={1}>{[resume.position, pay].filter(Boolean).join(', ')}</Txt>
          <StatusLine status={status} note={ago(item.at).toLowerCase()} />
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} c="inkText" />
      </Press>
      {open && (
        <Animated.View entering={APPEAR} style={styles.detail}>
          <ResumeSheet resume={resume} />
          <FormError dark text={set.error?.message} />
          {status !== 'interview' && (
            <PillButton tone="sky" label="Позвать на интервью" icon="chatbubbles" onPress={() => decide('interview')} />
          )}
          {status !== 'rejected' && <TextButton c="coral" label="Отказать" onPress={() => decide('rejected')} />}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter, alignItems: 'flex-start' },
  title: { marginTop: space.l, marginBottom: space.s },
  row: { flexDirection: 'row', gap: space.l, paddingHorizontal: space.gutter, paddingVertical: space.m, alignItems: 'center' },
  face: {
    width: 52, height: 52, borderRadius: radius.field, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center',
  },
  detail: { paddingHorizontal: space.gutter, paddingTop: space.xs, paddingBottom: space.xl, gap: space.m },
});
