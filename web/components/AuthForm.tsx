'use client';

import { type FormEvent, useState } from 'react';

import { ApiFail, send } from '@/lib/client';

import { Field } from './Field';
import { Disc } from './ui';

export function AuthForm({ next }: { next: string }) {
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<ApiFail | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFail(null);
    try {
      await send('POST', isNew ? '/auth/register' : '/auth/login', { email, password });
      window.location.assign(next);
    } catch (err) {
      setFail(err as ApiFail);
      setBusy(false);
    }
  };

  return (
    <form className="auth" onSubmit={submit} noValidate>
      <h1>{isNew ? 'Новый аккаунт' : 'С возвращением'}</h1>
      <div className="modes">
        <button type="button" aria-pressed={!isNew} onClick={() => { setIsNew(false); setFail(null); }}>Вход</button>
        <button type="button" aria-pressed={isNew} onClick={() => { setIsNew(true); setFail(null); }}>Регистрация</button>
      </div>
      <Field label="Почта" type="email" autoComplete="email" value={email} onText={setEmail} error={fail?.fields.email} />
      <Field
        label="Пароль" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} value={password} onText={setPassword}
        hint={isNew ? 'Не короче 8 символов' : undefined} error={fail?.fields.password}
      />
      {fail && !Object.keys(fail.fields).length && <p className="field-error" role="alert">{fail.message}</p>}
      <button className="pill" disabled={busy}>{isNew ? 'Создать аккаунт' : 'Войти'} <Disc /></button>
    </form>
  );
}
