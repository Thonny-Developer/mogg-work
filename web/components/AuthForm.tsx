'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';

import { ApiFail, send } from '@/lib/client';

import { CodeForm, type Sent } from './CodeForm';
import { Field } from './Field';
import { ResetForm } from './ResetForm';
import { Disc } from './ui';

export function AuthForm({ next }: { next: string }) {
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<ApiFail | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [forgot, setForgot] = useState(false);

  if (sent) return <CodeForm sent={sent} next={next} onBack={() => setSent(null)} />;
  if (forgot) return <ResetForm initialEmail={email} next={next} onBack={() => setForgot(false)} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFail(null);
    try {
      if (isNew) {
        setSent(await send<Sent>('POST', '/auth/register', { email, password, accept }));
        setBusy(false);
      } else {
        await send('POST', '/auth/login', { email, password });
        window.location.assign(next);
      }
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
      <Field
        label="Почта" type="email" autoComplete="email" value={email} onText={setEmail} error={fail?.fields.email}
        hint={isNew ? 'Пришлём на неё код' : undefined}
      />
      <Field
        label="Пароль" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} value={password} onText={setPassword}
        hint={isNew ? 'Не короче 8 символов' : undefined} error={fail?.fields.password}
      />
      {isNew && (
        <div>
          <label className="check">
            <input type="checkbox" checked={accept} aria-invalid={!!fail?.fields.accept} onChange={(e) => setAccept(e.target.checked)} />
            <span>
              Принимаю <Link href="/terms" target="_blank">пользовательское соглашение</Link> и даю согласие на обработку данных по{' '}
              <Link href="/privacy" target="_blank">политике конфиденциальности</Link>
            </span>
          </label>
          {fail?.fields.accept && <p className="field-error" role="alert">{fail.fields.accept}</p>}
        </div>
      )}
      {fail && !Object.keys(fail.fields).length && <p className="field-error" role="alert">{fail.message}</p>}
      <button className="pill" disabled={busy}>{isNew ? 'Получить код' : 'Войти'} <Disc /></button>
      {!isNew && <button type="button" className="link forgot" onClick={() => setForgot(true)}>Забыли пароль?</button>}
    </form>
  );
}
