import * as Haptics from 'expo-haptics';
import { type ComponentRef, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiFail } from '@/api/http';
import { PillButton, RoundButton, TextButton } from '@/components/Buttons';
import { Field } from '@/components/Field';
import { FormError } from '@/components/FormError';
import { goBack } from '@/components/NotFound';
import { Screen, SkyTop } from '@/components/Surface';
import { Txt } from '@/components/Txt';
import { enter } from '@/store/session';
import { space } from '@/theme';

export default function Login() {
  const { bottom } = useSafeAreaInsets();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    setFail({ fields });
    if (Object.keys(fields).length) return;
    setBusy(true);
    try {
      await enter(mode, email.trim(), password);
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
            <Txt v="display" accessibilityRole="header">{fresh ? 'Аккаунт' : 'Вход'}</Txt>
            <Txt v="strong">Один аккаунт для поиска работы, найма и сайта</Txt>
          </View>
        </SkyTop>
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
          <FormError text={fail.message} />
          <PillButton label={fresh ? 'Создать аккаунт' : 'Войти'} icon="arrow-forward" busy={busy} onPress={submit} />
          <TextButton
            label={fresh ? 'У меня уже есть аккаунт' : 'Создать новый аккаунт'}
            onPress={() => {
              setMode(fresh ? 'login' : 'register');
              setFail({ fields: {} });
            }}
          />
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter },
  close: { alignItems: 'flex-end', marginBottom: space.l },
  form: { gap: space.l },
});
