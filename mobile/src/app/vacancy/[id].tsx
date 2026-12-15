import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillButton, RoundButton, TextButton } from '@/components/Buttons';
import { SkillTag } from '@/components/Chip';
import { CompanyMark } from '@/components/CompanyMark';
import { Icon } from '@/components/Icon';
import { goBack, NotFound } from '@/components/NotFound';
import { Press } from '@/components/Press';
import { StatusLine } from '@/components/StatusLine';
import { Screen, SheetEdge, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { FORMATS, LEVELS } from '@/data/dictionaries';
import type { Vacancy } from '@/data/types';
import { ago, salaryRange } from '@/lib/format';
import { matchCount } from '@/lib/search';
import { missingForApply, OWN_COMPANY_ID, useApplication, useCompany, useStore, useVacancy } from '@/store';
import { color, radius, space } from '@/theme';

const APPEAR = FadeIn.duration(200);

export default function VacancyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vacancy = useVacancy(id);
  const company = useCompany(vacancy?.companyId ?? '');
  const skills = useStore((s) => s.resume.skills);
  const [footer, setFooter] = useState(120);

  if (!vacancy) return <NotFound title="Вакансия закрыта" text="Работодатель снял её с публикации." />;

  const matched = matchCount(vacancy, skills);
  const share = () =>
    Share.share({
      message: `${vacancy.title}, ${company?.name}\n${salaryRange(vacancy.from, vacancy.to)}\n${vacancy.city}, ${FORMATS[vacancy.format].toLowerCase()}`,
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
              onPress={() => router.push({ pathname: '/company/[id]', params: { id: vacancy.companyId } })}
            >
              <CompanyMark company={company} size={48} onSky />
              <View style={{ flex: 1 }}>
                <Txt v="strong">{company?.name}</Txt>
                <Txt v="small" c="skyText">{company?.field}</Txt>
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
            {skills.length > 0 && vacancy.companyId !== OWN_COMPANY_ID && (
              <Txt v="small" c="skyText" style={{ marginTop: space.s }}>
                {matched ? `В вашем резюме есть ${matched} из ${vacancy.stack.length}` : 'Этих навыков пока нет в вашем резюме'}
              </Txt>
            )}
          </View>
        </SkyTop>

        <SheetEdge />
        <View style={[styles.pad, styles.sheet]}>
          <Txt c="white">{vacancy.about}</Txt>
          <Points title="Что делать" items={vacancy.tasks} />
          <Points title="Что важно" items={vacancy.needs} />
        </View>
      </ScrollView>
      <ApplyBar vacancy={vacancy} onHeight={setFooter} />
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
  const application = useApplication(vacancy.id);
  const resume = useStore((s) => s.resume);
  const apply = useStore((s) => s.apply);
  const withdraw = useStore((s) => s.withdraw);
  const unpublish = useStore((s) => s.unpublish);
  const [confirming, setConfirming] = useState(false);

  const missing = missingForApply(resume);
  let content: ReactNode;

  if (vacancy.companyId === OWN_COMPANY_ID) {
    content = confirming ? (
      <View style={styles.row}>
        <Txt v="strong" c="white" style={{ flex: 1 }}>Снять вакансию с публикации?</Txt>
        <TextButton label="Оставить" c="sky" onPress={() => setConfirming(false)} />
        <TextButton
          label="Снять"
          c="coral"
          onPress={() => {
            goBack();
            unpublish(vacancy.id);
          }}
        />
      </View>
    ) : (
      <View style={styles.row}>
        <Txt v="strong" c="white" style={{ flex: 1 }}>Это ваша вакансия</Txt>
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
          <TextButton label="Отозвать" c="sky" onPress={() => withdraw(vacancy.id)} />
        )}
      </Animated.View>
    );
  } else if (missing.length) {
    content = (
      <View style={{ gap: space.m }}>
        <Txt v="small" c="inkText">Чтобы откликнуться, добавьте в резюме: {missing.join(', ')}.</Txt>
        <PillButton label="Заполнить резюме" icon="create" tone="sky" onPress={() => router.navigate('/resume')} />
      </View>
    );
  } else {
    content = (
      <PillButton
        label="Откликнуться"
        icon="arrow-up"
        tone="sky"
        hint={`Отправить резюме: ${resume.position}`}
        onPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          apply(vacancy.id);
        }}
      />
    );
  }

  return (
    <View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      style={[styles.bar, { paddingBottom: Math.max(bottom, space.l) }]}
    >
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
    backgroundColor: color.raised, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.l, minHeight: 60 },
});
