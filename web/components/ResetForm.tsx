'use client';

import { type FormEvent, useEffect, useState } from 'react';

import { ApiFail, send } from '@/lib/client';

import type { Sent } from './CodeForm';
import { Field } from './Field';
import { Disc } from './ui';

/** Два шага: почта, затем код из письма и новый пароль */
export function ResetForm({ initialEmail, next, onBack }: { initialEmail: string; next: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<ApiFail | null>(null);
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!sent) return;
    const until = Date.now() + sent.resendIn * 1000;
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [sent]);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setFail(null);
    setNote('');
    try {
      await job();
    } catch (e) {
      setFail(e as ApiFail);
    } finally {
      setBusy(false);
    }
  };

  const request = (e: FormEvent) => {
    e.preventDefault();
    run(async () => setSent(await send<Sent>('POST', '/auth/forgot', { email })));
  };

  const reset = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await send('POST', '/auth/reset', { ticket: sent!.ticket, code, password });
      window.location.assign(next);
    });
  };

  const general = fail && !Object.keys(fail.fields).length && <p className="field-error" role="alert">{fail.message}</p>;

  if (!sent) {
    return (
      <form className="auth pop" onSubmit={request} noValidate>
        <h1>Новый пароль</h1>
        <p>Пришлём код на почту, с которой вы регистрировались.</p>
        <Field label="Почта" type="email" autoComplete="email" value={email} onText={setEmail} error={fail?.fields.email} />
        {general}
        <button className="pill" disabled={busy}>{busy ? 'Отправляем' : 'Получить код'} <Disc /></button>
        <button type="button" className="link" onClick={onBack}>Вспомнил пароль</button>
      </form>
    );
  }

  return (
    <form className="auth pop" onSubmit={reset} noValidate>
      <h1>Код и пароль</h1>
      <p>Если аккаунт с почтой <strong className="break">{sent.email}</strong> есть, код уже в письме. Проверьте и «Спам».</p>
      <Field
        label="Код из письма" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
        onText={(t) => setCode(t.replace(/\D/g, ''))} error={fail?.fields.code}
      />
      <Field
        label="Новый пароль" type="password" autoComplete="new-password" value={password} onText={setPassword}
        hint="Не короче 8 символов. Все прежние входы закроются." error={fail?.fields.password}
      />
      {general}
      {note && <p className="muted" role="status">{note}</p>}
      <button className="pill" disabled={busy}>{busy ? 'Сохраняем' : 'Сохранить пароль'} <Disc /></button>
      <div className="code-more">
        {left > 0 ? (
          <span className="muted">Новый код через {left} с</span>
        ) : (
          <button
            type="button" className="link"
            onClick={() => run(async () => {
              setSent(await send<Sent>('POST', '/auth/forgot/resend', { ticket: sent.ticket }).catch((e) => {
                // Для выдуманного билета повтор невозможен: начинаем заново, ответ снаружи тот же
                if (e instanceof ApiFail && e.code === 'code_expired') return send<Sent>('POST', '/auth/forgot', { email: sent.email });
                throw e;
              }));
              setNote('Новый код отправлен. Прежний больше не подойдёт.');
            })}
          >
            Отправить новый код
          </button>
        )}
        <button type="button" className="link" onClick={() => { setSent(null); setFail(null); }}>Изменить почту</button>
      </div>
    </form>
  );
}
