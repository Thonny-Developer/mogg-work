import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ApiFail } from '@/api/http';
import { confirmCode, resendCode, type Sent } from '@/store/session';
import { color, radius, space } from '@/theme';

import { PillButton, TextButton } from './Buttons';
import { FormError } from './FormError';
import { Txt } from './Txt';

const LENGTH = 6;
const APPEAR = FadeIn.duration(120);

type Props = { sent: Sent; onDone: () => void; onBack: () => void };

export function CodeStep({ sent, onDone, onBack }: Props) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [note, setNote] = useState<string>();
  const [focused, setFocused] = useState(false);
  const [until, setUntil] = useState(() => Date.now() + sent.resendIn * 1000);
  const [left, setLeft] = useState(sent.resendIn);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [until]);

  const explain = (e: unknown) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setError(e instanceof ApiFail ? (e.fields.code ?? e.message) : 'Не получилось. Попробуйте ещё раз.');
  };

  const check = async (value: string) => {
    if (busy) return;
    if (value.length < LENGTH) return setError('В коде шесть цифр');
    setBusy(true);
    setError(undefined);
    setNote(undefined);
    try {
      await confirmCode(sent.ticket, value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onDone();
    } catch (e) {
      explain(e);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(undefined);
    try {
      const again = await resendCode(sent.ticket);
      setLeft(again.resendIn);
      setUntil(Date.now() + again.resendIn * 1000);
      setCode('');
      setNote('Новый код отправлен. Прежний больше не подойдёт.');
    } catch (e) {
      explain(e);
    }
  };

  return (
    <View style={styles.form}>
      <Txt>Отправили шесть цифр на <Txt v="strong">{sent.email}</Txt>. Если письма нет, проверьте «Спам».</Txt>
      <View>
        <View style={styles.cells} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: LENGTH }, (_, i) => (
            <View key={i} style={[styles.cell, focused && i === code.length && styles.now, !!error && styles.bad]}>
              {code[i] && (
                <Animated.View entering={APPEAR}><Txt v="number" maxFontSizeMultiplier={1}>{code[i]}</Txt></Animated.View>
              )}
            </View>
          ))}
        </View>
        {/* Одно настоящее поле поверх ячеек: работают вставка, автоподстановка и скринридер */}
        <TextInput
          value={code}
          autoFocus
          editable={!busy}
          inputMode="numeric"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          accessibilityLabel="Код из письма, шесть цифр"
          caretHidden
          style={styles.input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={(t) => {
            const value = t.replace(/\D/g, '').slice(0, LENGTH);
            setCode(value);
            setError(undefined);
            if (value.length === LENGTH) check(value);
          }}
        />
      </View>
      <FormError text={error} />
      {note && !error && <Txt v="small" c="skyText" accessibilityLiveRegion="polite">{note}</Txt>}
      <PillButton label="Подтвердить" icon="checkmark" busy={busy} onPress={() => check(code)} />
      {left > 0 ? (
        <Txt v="label" c="skyText" style={styles.wait}>Новый код через {left} с</Txt>
      ) : (
        <TextButton label="Отправить новый код" onPress={resend} />
      )}
      <TextButton label="Изменить почту" onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.l },
  cells: { flexDirection: 'row', gap: 6 },
  cell: {
    flex: 1, height: 68, borderRadius: radius.field, borderWidth: 2, borderColor: color.white, backgroundColor: color.white,
    alignItems: 'center', justifyContent: 'center',
  },
  now: { borderColor: color.ink },
  bad: { borderColor: color.error },
  input: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent', fontSize: 16 },
  wait: { minHeight: 36, textAlignVertical: 'center', paddingTop: 8 },
});
