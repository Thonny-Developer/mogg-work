import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { PillButton, TextButton } from '@/components/Buttons';
import { Chip } from '@/components/Chip';
import { Field } from '@/components/Field';
import { FormError } from '@/components/FormError';
import { Press } from '@/components/Press';
import { ResumeSheet } from '@/components/ResumeSheet';
import { Screen, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { STACKS } from '@/data/dictionaries';
import type { Experience } from '@/data/types';
import { resumeProgress, useStore } from '@/store';
import { useAuth } from '@/store/auth';
import { leave } from '@/store/session';
import { color, radius, space, TAB_BAR_SPACE } from '@/theme';

export default function ResumeScreen() {
  const [preview, setPreview] = useState(false);
  const resume = useStore((s) => s.resume);
  const signedIn = useAuth((s) => !!s.user);
  const progress = resumeProgress(resume);

  return (
    <Screen sky>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 40 }}
      >
        <SkyTop>
          <View style={styles.pad}>
            <View accessible accessibilityRole="header">
              <Txt v="display">{progress}%</Txt>
              <Txt v="strong">резюме заполнено, {signedIn ? 'правки сохраняются сами' : 'черновик хранится на телефоне'}</Txt>
            </View>
            <View
              style={styles.progress}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progress }}
            >
              <View style={[styles.fill, { width: `${progress}%` }]} />
            </View>
            <View style={styles.modes} accessibilityRole="tablist">
              <Mode label="Редактор" on={!preview} onPress={() => setPreview(false)} />
              <Mode label="Как увидит работодатель" wide on={preview} onPress={() => setPreview(true)} />
            </View>
          </View>
        </SkyTop>
        <View style={styles.pad}>{preview ? <ResumeSheet resume={resume} /> : <Editor />}</View>
        <Account />
      </KeyboardAwareScrollView>
    </Screen>
  );
}

function Mode({ label, on, wide, onPress }: { label: string; on: boolean; wide?: boolean; onPress: () => void }) {
  return (
    <Press
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      outer={{ flex: wide ? 2 : 1 }}
      style={[styles.mode, on && { backgroundColor: color.ink }]}
      onPress={onPress}
    >
      <Txt v="label" c={on ? 'white' : 'ink'} center numberOfLines={1} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit>
        {label}
      </Txt>
    </Press>
  );
}

function Editor() {
  const resume = useStore((s) => s.resume);
  const set = useStore((s) => s.setResume);
  const toggleSkill = useStore((s) => s.toggleSkill);
  const addExperience = useStore((s) => s.addExperience);

  return (
    <View style={styles.form}>
      <View style={styles.group}>
        <Field label="Имя и фамилия" maxLength={120} value={resume.name} onChangeText={(name) => set({ name })} autoComplete="name" autoCapitalize="words" />
        <Field label="Желаемая должность" maxLength={120} value={resume.position} onChangeText={(position) => set({ position })} placeholder="Например, тестировщик" />
        <Field
          label="Почта или телефон" maxLength={160} value={resume.contact} onChangeText={(contact) => set({ contact })}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
        />
        <View style={styles.pair}>
          <Field flex label="Город" maxLength={80} value={resume.city} onChangeText={(city) => set({ city })} />
          <Field
            flex label="Зарплата, тыс. ₸" value={resume.salary} inputMode="numeric" maxLength={5}
            onChangeText={(t) => set({ salary: t.replace(/\D/g, '') })}
          />
        </View>
      </View>

      <View style={styles.group}>
        <Txt v="heading" accessibilityRole="header">Навыки</Txt>
        <Txt v="small" c="skyText">По ним подбираются вакансии на главной.</Txt>
        <View style={styles.chips}>
          {STACKS.map((s) => <Chip key={s} label={s} selected={resume.skills.includes(s)} onToggle={toggleSkill} />)}
        </View>
      </View>

      <View style={styles.group}>
        <Txt v="heading" accessibilityRole="header">О себе</Txt>
        <Field
          label="Что умеете и что ищете" value={resume.about} onChangeText={(about) => set({ about })} multiline maxLength={2000}
        />
      </View>

      <View style={styles.group}>
        <Txt v="heading" accessibilityRole="header">Опыт</Txt>
        {resume.experience.map((e, i) => <ExperienceCard key={e.id} item={e} index={i} />)}
        {resume.experience.length < 30 && (
          <PillButton
            label={resume.experience.length ? 'Добавить ещё место' : 'Добавить место работы'} icon="add" tone="white"
            onPress={addExperience}
          />
        )}
      </View>

      <View style={styles.group}>
        <Txt v="heading" accessibilityRole="header">Образование</Txt>
        <Field
          label="Учебное заведение и специальность" maxLength={1000} value={resume.education} onChangeText={(education) => set({ education })} multiline
          style={{ minHeight: 80 }}
        />
      </View>
    </View>
  );
}

function Account() {
  const user = useAuth((s) => s.user);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const out = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await leave();
    } catch (e) {
      setError(e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.pad, styles.account]}>
      <Txt v="heading" accessibilityRole="header">Аккаунт</Txt>
      <Txt>{user ? user.email : 'Войдите, и резюме будет доступно на сайте и другом телефоне.'}</Txt>
      <FormError text={error} />
      {user ? (
        <TextButton label={busy ? 'Выходим' : 'Выйти'} onPress={() => !busy && out()} />
      ) : (
        <PillButton label="Войти" icon="log-in" onPress={() => router.push('/login')} />
      )}
      <TextButton label="Политика конфиденциальности" onPress={() => router.push('/legal/privacy')} />
      <TextButton label="Пользовательское соглашение" onPress={() => router.push('/legal/terms')} />
    </View>
  );
}

function ExperienceCard({ item, index }: { item: Experience; index: number }) {
  const update = useStore((s) => s.updateExperience);
  const remove = useStore((s) => s.removeExperience);
  const [confirming, setConfirming] = useState(false);
  const empty = !item.role && !item.company && !item.period && !item.details;

  return (
    <View style={styles.card}>
      <Field label="Должность" maxLength={120} value={item.role} onChangeText={(role) => update(item.id, { role })} />
      <Field label="Компания" maxLength={120} value={item.company} onChangeText={(company) => update(item.id, { company })} />
      <Field label="Период" maxLength={60} value={item.period} onChangeText={(period) => update(item.id, { period })} placeholder="2023–2025" />
      <Field label="Что сделали" maxLength={2000} value={item.details} onChangeText={(details) => update(item.id, { details })} multiline />
      {confirming ? (
        <View style={styles.confirm}>
          <Txt v="label" style={{ flex: 1 }}>Удалить это место работы?</Txt>
          <TextButton label="Оставить" onPress={() => setConfirming(false)} />
          <TextButton label="Удалить" c="error" onPress={() => remove(item.id)} />
        </View>
      ) : (
        <TextButton
          label={`Удалить место работы ${index + 1}`}
          onPress={() => (empty ? remove(item.id) : setConfirming(true))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter },
  progress: { height: 12, borderRadius: 6, backgroundColor: color.skyDeep, marginTop: space.l, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: color.ink },
  modes: { flexDirection: 'row', backgroundColor: color.skyDeep, borderRadius: radius.pill, padding: 4, marginTop: space.l },
  mode: { minHeight: 44, borderRadius: radius.pill, justifyContent: 'center', paddingHorizontal: space.m },
  account: { marginTop: space.xxl, gap: space.m },
  form: { gap: space.xxl },
  group: { gap: space.l },
  pair: { flexDirection: 'row', gap: space.m },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  card: { backgroundColor: color.skyDeep, borderRadius: radius.card, padding: space.l, gap: space.l },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: space.l },
});
