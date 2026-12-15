import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { briefFromCache, useApply, useFresh, useUnpublish, useVacancy, useWithdraw } from '@/api/hooks';
import { ApiFail } from '@/api/http';
import { PillButton, RoundButton, TextButton } from '@/components/Buttons';
import { SkillTag } from '@/components/Chip';
import { CompanyMark } from '@/components/CompanyMark';
import { FormError } from '@/components/FormError';
import { Icon } from '@/components/Icon';
import { ListState } from '@/components/ListState';
import { goBack, NotFound } from '@/components/NotFound';
import { Press } from '@/components/Press';
import { StatusLine } from '@/components/StatusLine';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { FORMATS, LEVELS } from '@/data/dictionaries';
import type { Vacancy } from '@/data/types';
import { ago, salaryRange } from '@/lib/format';
import { matchCount } from '@/lib/search';
import { missingForApply, useStore } from '@/store';
import { useAuth } from '@/store/auth';
import { color, radius, space } from '@/theme';

const APPEAR = FadeIn.duration(200);

export default function VacancyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useVacancy(id);
  useFresh(query);
  const full = query.data;
  const vacancy = full ?? briefFromCache(id);
  const skills = useStore((s) => s.resume.skills);
  const [footer, setFooter] = useState(120);

  if (query.error instanceof ApiFail && [400, 404].includes(query.error.status)) {
    return <NotFound title="Вакансия не найдена" text="Возможно, работодатель её удалил." />;
  }
  if (!vacancy) {
    return (
      <Screen>
        <SkyTop><View style={styles.pad}><RoundButton icon="arrow-back" label="Назад" onPress={goBack} /></View></SkyTop>
        <SheetEdge />
        <ListState query={query} />
      </Screen>
    );
  }
  const { company } = vacancy;

  const matched = matchCount(vacancy, skills);
  const share = () =>
    Share.share({
      message: `${vacancy.title}, ${company.name}\n${salaryRange(vacancy.from, vacancy.to)}\n${vacancy.city}, ${FORMATS[vacancy.format].toLowerCase()}`,
    }).catch(() => {});

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: footer + space.xl }}>
        <SkyTop>
          <View style={styles.pad}>
            <View style={styles.nav}>
              <RoundButton icon="arrow-back" label="Назад" onPress={goBack} />
              <RoundButton icon="share-social" label="Поделиться вакансией" onPress={share} />
            </View>

            <Txt v="title" accessibilityRole="header">{vacancy.title}</Txt>
            <Txt v="number" style={styles.salary} numberOfLines={1} adjustsFontSizeToFit>
              {salaryRange(vacancy.from, vacancy.to)}
            </Txt>

            <Press
              style={styles.company}
              accessibilityHint="Открыть профиль компании"
              onPress={() => router.push({ pathname: '/company/[id]', params: { id: company.id } })}
            >
              <CompanyMark company={company} size={48} onSky />
              <View style={{ flex: 1 }}>
                <Txt v="strong">{company.name}</Txt>
                <Txt v="small" c="skyText">{company.field}</Txt>
              </View>
              <Icon name="chevron-forward" />
            </Press>

            <View style={styles.facts}>
              <Fact icon="navigate" text={`${vacancy.city}, ${FORMATS[vacancy.format].toLowerCase()}`} />
              <Fact icon="trending-up" text={`Уровень ${LEVELS[vacancy.level]}`} />
              <Fact icon="calendar" text={`Опубликована: ${ago(vacancy.postedAt).toLowerCase()}`} />
            </View>

            <View style={styles.tags}>
              {vacancy.stack.map((s) => <SkillTag key={s} label={s} matched={skills.includes(s)} />)}
            </View>
            {skills.length > 0 && full && !full.mine && (
              <Txt v="small" c="skyText" style={{ marginTop: space.s }}>
                {matched ? `В вашем резюме есть ${matched} из ${vacancy.stack.length}` : 'Этих навыков пока нет в вашем резюме'}
              </Txt>
            )}
          </View>
        </SkyTop>

        <SheetEdge />
        <ListState query={query} />
        {full && (
          <View style={[styles.pad, styles.sheet]}>
            <Txt c="white">{full.about}</Txt>
            <Points title="Что делать" items={full.tasks} />
            <Points title="Что важно" items={full.needs} />
          </View>
        )}
      </ScrollView>
      {full && <ApplyBar vacancy={full} onHeight={setFooter} />}
    </Screen>
  );
}

function Fact({ icon, text }: { icon: 'navigate' | 'trending-up' | 'calendar'; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} />
      <Txt v="label" style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <View style={styles.points}>
      <Txt v="heading" c="white" accessibilityRole="header">{title}</Txt>
      {items.map((t) => (
        <View key={t} style={styles.point}>
          <View style={styles.dot} />
          <Txt c="white" style={{ flex: 1 }}>{t}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Закреплённая панель: отклик, его статус или управление своей вакансией */
function ApplyBar({ vacancy, onHeight }: { vacancy: Vacancy; onHeight: (h: number) => void }) {
  const { bottom } = useSafeAreaInsets();
  const signedIn = useAuth((s) => !!s.user);
  const resume = useStore((s) => s.resume);
  const apply = useApply(vacancy.id);
  const withdraw = useWithdraw(vacancy.id);
  const unpublish = useUnpublish(vacancy.id);
  const [confirming, setConfirming] = useState(false);

  const { application } = vacancy;
  const missing = missingForApply(resume);
  const error = apply.error ?? withdraw.error ?? unpublish.error;
  let content: ReactNode;

  if (vacancy.mine && !vacancy.closed) {
    content = confirming ? (
      <View style={styles.row}>
        <Txt v="strong" c="white" style={{ flex: 1 }}>Снять вакансию с публикации?</Txt>
        <TextButton label="Оставить" c="sky" onPress={() => setConfirming(false)} />
        <TextButton label="Снять" c="coral" onPress={() => !unpublish.isPending && unpublish.mutate(undefined, { onSuccess: goBack })} />
      </View>
    ) : (
      <View style={{ gap: space.s }}>
        <PillButton
          label="Отклики" icon="people" tone="sky"
          onPress={() => router.push({ pathname: '/employer/[id]', params: { id: vacancy.id } })}
        />
        <TextButton label="Снять с публикации" c="sky" onPress={() => setConfirming(true)} />
      </View>
    );
  } else if (application) {
    content = (
      <Animated.View entering={APPEAR} style={styles.row} accessibilityLiveRegion="polite">
        <View style={{ flex: 1 }}>
          <Txt v="strong" c="white">Ваш отклик</Txt>
          <StatusLine status={application.status} note={ago(application.at).toLowerCase()} />
        </View>
        {application.status !== 'rejected' && (
          <TextButton label="Отозвать" c="sky" onPress={() => !withdraw.isPending && withdraw.mutate(application.id)} />
        )}
      </Animated.View>
    );
  } else if (vacancy.closed) {
    content = (
      <View style={styles.row}>
        <Txt v="strong" c="white" style={{ flex: 1 }}>Вакансия закрыта, откликнуться уже нельзя</Txt>
      </View>
    );
  } else if (!signedIn) {
    content = (
      <View style={{ gap: space.m }}>
        <Txt v="small" c="inkText">Войдите, чтобы отправить резюме и получить ответ.</Txt>
        <PillButton label="Войти и откликнуться" icon="log-in" tone="sky" onPress={() => router.push('/login')} />
      </View>
    );
  } else if (missing.length) {
    content = (
      <View style={{ gap: space.m }}>
        <Txt v="small" c="inkText">Чтобы откликнуться, добавьте в резюме: {missing.join(', ')}.</Txt>
        <PillButton label="Заполнить резюме" icon="create" tone="sky" onPress={() => router.dismissTo('/resume')} />
      </View>
    );
  } else {
    content = (
      <PillButton
        label="Откликнуться"
        icon="arrow-up"
        tone="sky"
        busy={apply.isPending}
        hint={`Отправить резюме: ${resume.position}`}
        onPress={() =>
          apply.mutate(undefined, {
            onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
            onError: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
          })
        }
      />
    );
  }

  return (
    <View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      style={[styles.bar, { paddingBottom: Math.max(bottom, space.l) }]}
    >
      <FormError dark text={error?.message} />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter },
  nav: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.xl },
  salary: { marginTop: space.s },
  company: {
    marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, borderRadius: radius.card,
    backgroundColor: color.white,
  },
  facts: { marginTop: space.l, gap: space.s },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tags: { marginTop: space.l, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sheet: { gap: space.xl, paddingTop: space.xs },
  points: { gap: space.m },
  point: { flexDirection: 'row', gap: space.m },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.sky, marginTop: 8 },
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: space.m, paddingHorizontal: space.gutter,
    backgroundColor: color.raised, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, gap: space.s,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.l, minHeight: 60 },
});
