import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillButton, RoundButton } from '@/components/Buttons';
import { Chip } from '@/components/Chip';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/NotFound';
import { Screen, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { FORMATS, LEVELS, STACKS } from '@/data/dictionaries';
import type { Format, Level } from '@/data/types';
import { type FormErrors, lines, validate, type VacancyForm } from '@/lib/vacancyForm';
import { useStore } from '@/store';
import { space } from '@/theme';

const digits = (t: string) => t.replace(/\D/g, '');
const ORDER: (keyof VacancyForm)[] = ['company', 'title', 'from', 'to', 'city', 'stack', 'about'];

export default function NewVacancy() {
  const { bottom } = useSafeAreaInsets();
  const own = useStore((s) => s.ownCompany);
  const publish = useStore((s) => s.publish);
  const [form, setForm] = useState<VacancyForm>(() => ({
    company: own.name, title: '', from: '', to: '', city: own.city, format: 'office', level: 'middle', stack: [],
    about: '', tasks: '', needs: '',
  }));
  const [tried, setTried] = useState(false);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const tops = useRef<Partial<Record<keyof VacancyForm, number>>>({});

  // Ошибки видны после первой попытки и исчезают по мере исправления
  const errors: FormErrors = tried ? validate(form) : {};
  const patch = (p: Partial<VacancyForm>) => setForm((f) => ({ ...f, ...p }));
  const place = (e: LayoutChangeEvent, ...keys: (keyof VacancyForm)[]) => {
    for (const k of keys) tops.current[k] = e.nativeEvent.layout.y;
  };

  const submit = () => {
    const found = validate(form);
    const first = ORDER.find((k) => found[k]);
    if (first) {
      setTried(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      scroll.current?.scrollTo({ y: Math.max(0, (tops.current[first] ?? 0) - 24), animated: true });
      return;
    }
    const id = publish(
      {
        title: form.title.trim(), from: Number(form.from), to: Number(form.to), city: form.city.trim(),
        format: form.format, level: form.level, stack: form.stack, about: form.about.trim(),
        tasks: lines(form.tasks), needs: lines(form.needs),
      },
      { name: form.company.trim(), city: form.city.trim() },
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace({ pathname: '/vacancy/[id]', params: { id } });
  };

  return (
    <Screen sky>
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottom + space.xxl }]}
      >
        <View style={styles.bleed}>
          <SkyTop>
            <View style={styles.head}>
              <Txt v="title" accessibilityRole="header" style={{ flex: 1 }}>Новая вакансия</Txt>
              <RoundButton icon="close" label="Закрыть без публикации" onPress={goBack} />
            </View>
          </SkyTop>
        </View>

        <View onLayout={(e) => place(e, 'company')}>
          <Field label="Компания" value={form.company} onChangeText={(company) => patch({ company })} error={errors.company} />
        </View>
        <View onLayout={(e) => place(e, 'title')}>
          <Field label="Должность" value={form.title} onChangeText={(title) => patch({ title })} error={errors.title} placeholder="Например, iOS-разработчик" />
        </View>
        <View style={styles.pair} onLayout={(e) => place(e, 'from', 'to')}>
          <Field flex label="От, тыс. ₸" inputMode="numeric" maxLength={5} value={form.from} onChangeText={(t) => patch({ from: digits(t) })} error={errors.from} />
          <Field flex label="До, тыс. ₸" inputMode="numeric" maxLength={5} value={form.to} onChangeText={(t) => patch({ to: digits(t) })} error={errors.to} />
        </View>
        <View onLayout={(e) => place(e, 'city')}>
          <Field label="Город" value={form.city} onChangeText={(city) => patch({ city })} error={errors.city} />
        </View>

        <Choice<Format> label="Где работать" options={FORMATS} value={form.format} onChange={(format) => patch({ format })} />
        <Choice<Level> label="Уровень" options={LEVELS} value={form.level} onChange={(level) => patch({ level })} />

        <View style={styles.choice} onLayout={(e) => place(e, 'stack')}>
          <Txt v="label">Стек</Txt>
          <View style={styles.chips}>
            {STACKS.map((s) => (
              <Chip
                key={s}
                label={s}
                selected={form.stack.includes(s)}
                onToggle={() =>
                  setForm((f) => ({ ...f, stack: f.stack.includes(s) ? f.stack.filter((x) => x !== s) : [...f.stack, s] }))
                }
              />
            ))}
          </View>
          {errors.stack && (
            <View style={styles.error} accessibilityLiveRegion="polite">
              <Icon name="alert-circle" size={16} c="error" />
              <Txt v="small" c="error">{errors.stack}</Txt>
            </View>
          )}
        </View>

        <View onLayout={(e) => place(e, 'about')}>
          <Field label="О работе" value={form.about} onChangeText={(about) => patch({ about })} error={errors.about} multiline maxLength={800} />
        </View>
        <Field label="Что делать" hint="Каждая задача с новой строки" value={form.tasks} onChangeText={(tasks) => patch({ tasks })} multiline />
        <Field label="Что важно" hint="Каждое требование с новой строки" value={form.needs} onChangeText={(needs) => patch({ needs })} multiline />

        <PillButton label="Опубликовать" icon="arrow-up" onPress={submit} />
      </KeyboardAwareScrollView>
    </Screen>
  );
}

type ChoiceProps<T extends string> = { label: string; options: Record<T, string>; value: T; onChange: (value: T) => void };

function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <View style={styles.choice} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Txt v="label">{label}</Txt>
      <View style={styles.chips}>
        {(Object.keys(options) as T[]).map((k) => (
          <Chip key={k} single label={options[k]} selected={value === k} onToggle={() => onChange(k)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, gap: space.xl },
  bleed: { marginHorizontal: -space.gutter, marginBottom: -space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.l, paddingHorizontal: space.gutter },
  pair: { flexDirection: 'row', gap: space.m, alignItems: 'flex-start' },
  choice: { gap: space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  error: { flexDirection: 'row', gap: 6, alignItems: 'center' },
});
