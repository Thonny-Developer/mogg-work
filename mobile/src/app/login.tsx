import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiFail } from '@/api/http';
import { PillButton, RoundButton, TextButton } from '@/components/Buttons';
import { CodeStep } from '@/components/CodeStep';
import { Field } from '@/components/Field';
import { FormError } from '@/components/FormError';
import { Icon } from '@/components/Icon';
import { goBack } from '@/components/NotFound';
import { Press } from '@/components/Press';
import { Screen, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { type Sent, signIn, signUp } from '@/store/session';
import { color, space } from '@/theme';

export default function Login() {
  const { bottom } = useSafeAreaInsets();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<{ message?: string; fields: Record<string, string> }>({ fields: {} });
  const second = useRef<ComponentRef<typeof TextInput>>(null);
  const fresh = mode === 'register';

  const submit = async () => {
    if (busy) return;
    const fields: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) fields.email = 'Проверьте адрес почты';
    if (password.length < 8) fields.password = 'Не короче 8 символов';
    if (fresh && !accept) fields.accept = 'Чтобы создать аккаунт, примите документы';
    setFail({ fields });
    if (Object.keys(fields).length) return;
    setBusy(true);
    try {
      if (fresh) return setSent(await signUp(email.trim(), password, accept));
      await signIn(email.trim(), password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      goBack();
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const known = e instanceof ApiFail ? e : new ApiFail(0, 'Не получилось войти. Попробуйте ещё раз.');
      setFail({ message: Object.keys(known.fields).length ? undefined : known.message, fields: known.fields });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen sky>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottom + space.xxl }}
      >
        <SkyTop>
          <View style={styles.pad}>
            <View style={styles.close}><RoundButton icon="close" label="Закрыть" onPress={goBack} /></View>
            <Txt v="display" accessibilityRole="header">{sent ? 'Код' : fresh ? 'Аккаунт' : 'Вход'}</Txt>
            {!sent && <Txt v="strong">Один аккаунт для поиска работы, найма и сайта</Txt>}
          </View>
        </SkyTop>
        {sent ? (
          <View style={styles.pad}>
            <CodeStep sent={sent} onDone={goBack} onBack={() => setSent(null)} />
          </View>
        ) : (
          <View style={[styles.pad, styles.form]}>
            <Field
              label="Почта" value={email} onChangeText={setEmail} error={fail.fields.email} maxLength={254}
              autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="username"
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => second.current?.focus()}
            />
            <Field
              input={second} label="Пароль" value={password} onChangeText={setPassword} error={fail.fields.password} maxLength={200}
              hint={fresh ? 'Не короче 8 символов' : undefined} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false}
              autoComplete={fresh ? 'new-password' : 'current-password'} textContentType={fresh ? 'newPassword' : 'password'}
              returnKeyType="go" onSubmitEditing={submit}
            />
            <TextButton label={shown ? 'Скрыть пароль' : 'Показать пароль'} onPress={() => setShown(!shown)} />
            {fresh && (
              <View style={styles.accept}>
                <Press
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: accept }}
                  accessibilityLabel="Принимаю пользовательское соглашение и даю согласие на обработку данных по политике конфиденциальности"
                  hitSlop={8}
                  style={[styles.box, accept && styles.boxOn, !!fail.fields.accept && !accept && styles.boxBad]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setAccept(!accept);
                  }}
                >
                  {accept && <Icon name="checkmark" size={20} c="sky" />}
                </Press>
                <Txt v="small" style={styles.acceptText}>
                  Принимаю{' '}
                  <Txt v="small" style={styles.link} accessibilityRole="link" onPress={() => router.push('/legal/terms')}>
                    пользовательское соглашение
                  </Txt>{' '}
                  и даю согласие на обработку данных по{' '}
                  <Txt v="small" style={styles.link} accessibilityRole="link" onPress={() => router.push('/legal/privacy')}>
                    политике конфиденциальности
                  </Txt>
                </Txt>
              </View>
            )}
            <FormError text={fail.message ?? fail.fields.accept} />
            <PillButton label={fresh ? 'Получить код' : 'Войти'} icon="arrow-forward" busy={busy} onPress={submit} />
            <TextButton
              label={fresh ? 'У меня уже есть аккаунт' : 'Создать новый аккаунт'}
              onPress={() => {
                setMode(fresh ? 'login' : 'register');
                setFail({ fields: {} });
              }}
            />
          </View>
        )}
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter },
  close: { alignItems: 'flex-end', marginBottom: space.l },
  form: { gap: space.l },
  accept: { flexDirection: 'row', gap: space.m, alignItems: 'flex-start' },
  acceptText: { flex: 1, fontSize: 14, lineHeight: 20 },
  link: { fontSize: 14, lineHeight: 20, textDecorationLine: 'underline' },
  box: {
    width: 32, height: 32, borderRadius: 10, borderWidth: 2, borderColor: color.white, backgroundColor: color.white,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: color.ink, borderColor: color.ink },
  boxBad: { borderColor: color.error },
});
