import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useFresh, useMyVacancies } from '@/api/hooks';
import { PillButton } from '@/components/Buttons';
import { Empty } from '@/components/Empty';
import { ListState, SignInFirst, usePull } from '@/components/ListState';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { VacancyRow } from '@/components/VacancyRow';
import type { MyVacancy } from '@/data/types';
import { plural, vacanciesWord } from '@/lib/format';
import { useAuth } from '@/store/auth';
import { space, TAB_BAR_SPACE } from '@/theme';

const openApplicants = (id: string) => router.push({ pathname: '/employer/[id]', params: { id } });

export default function Employer() {
  const signedIn = useAuth((s) => !!s.user);
  const query = useMyVacancies();
  useFresh(query, signedIn);
  const pull = usePull(query.refetch, signedIn);
  const own = query.items;

  return (
    <Screen>
      <ScrollView
        refreshControl={pull}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 24 }}
      >
        <SkyTop>
          <View style={styles.pad}>
            <View accessible accessibilityRole="header">
              <Txt v="display">{own.length}</Txt>
              <Txt v="strong">{vacanciesWord(own.length)} у вас в публикации</Txt>
            </View>
            <PillButton label="Новая вакансия" icon="add" onPress={() => router.push(signedIn ? '/employer/new' : '/login')} />
          </View>
        </SkyTop>
        <SheetEdge />
        {!signedIn ? (
          <SignInFirst text="Войдите, чтобы публиковать вакансии и отвечать на отклики." />
        ) : own.length ? (
          <>
            <Txt v="heading" c="white" accessibilityRole="header" style={styles.head}>Отклики по вакансиям</Txt>
            {own.map((v) => <VacancyRow key={v.id} vacancy={v} extra={<Inbox vacancy={v} />} onPress={openApplicants} />)}
          </>
        ) : query.data ? (
          <Empty
            title="Вакансий пока нет"
            text="Укажите должность, вилку и стек. После публикации вакансия сразу появится в поиске."
          />
        ) : (
          <ListState query={query} />
        )}
      </ScrollView>
    </Screen>
  );
}

function Inbox({ vacancy }: { vacancy: MyVacancy }) {
  const { applications: n, fresh } = vacancy;
  if (!n) return <Txt v="small" c="inkText">Откликов пока нет</Txt>;
  return (
    <Txt v="small" c="inkText">
      {n} {plural(n, 'отклик', 'отклика', 'откликов')}
      {fresh > 0 && <Txt v="label" c="mint">, {fresh} {plural(fresh, 'новый', 'новых', 'новых')}</Txt>}
    </Txt>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter, gap: space.xl },
  head: { paddingHorizontal: space.gutter, paddingBottom: 4 },
});
