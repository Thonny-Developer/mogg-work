'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';

import { ApiFail, send } from '@/lib/client';

import { Disc } from './ui';

export type Sent = { ticket: string; email: string; resendIn: number };

const LENGTH = 6;

export function CodeForm({ sent, next, onBack }: { sent: Sent; next: string; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<ApiFail | null>(null);
  const [note, setNote] = useState('');
  const [until, setUntil] = useState(() => Date.now() + sent.resendIn * 1000);
  const [left, setLeft] = useState(sent.resendIn);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [until]);

  const check = async (value: string) => {
    if (busy) return;
    setBusy(true);
    setFail(null);
    setNote('');
    try {
      await send('POST', '/auth/verify', { ticket: sent.ticket, code: value });
      window.location.assign(next);
    } catch (err) {
      setFail(err as ApiFail);
      setCode('');
      setBusy(false);
      input.current?.focus();
    }
  };

  const resend = async () => {
    setFail(null);
    try {
      const again = await send<Sent>('POST', '/auth/resend', { ticket: sent.ticket });
      setUntil(Date.now() + again.resendIn * 1000);
      setNote('Новый код отправлен. Прежний больше не подойдёт.');
      setCode('');
      input.current?.focus();
    } catch (err) {
      setFail(err as ApiFail);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === LENGTH) return check(code);
    setFail(new ApiFail(400, 'В коде шесть цифр'));
  };
  const error = fail && (fail.fields.code ?? fail.message);

  return (
    <form className="auth pop" onSubmit={submit} noValidate>
      <h1>Код из письма</h1>
      <p>Отправили шесть цифр на <strong className="break">{sent.email}</strong>. Если письма нет, проверьте «Спам».</p>
      <div className="code" data-bad={!!error}>
        {/* Одно настоящее поле: работают вставка, автоподстановка и скринридер. Ячейки только рисуют цифры. */}
        <input
          ref={input} value={code} autoFocus inputMode="numeric" autoComplete="one-time-code" aria-label="Код из письма"
          aria-invalid={!!error} aria-describedby="code-note" disabled={busy}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, '').slice(0, LENGTH);
            setCode(value);
            setFail(null);
            if (value.length === LENGTH) check(value);
          }}
        />
        {Array.from({ length: LENGTH }, (_, i) => (
          <span key={i} aria-hidden data-now={i === code.length}>{code[i] && <b>{code[i]}</b>}</span>
        ))}
      </div>
      <div id="code-note" aria-live="polite">
        {error ? <p className="field-error">{error}</p> : note && <p className="muted">{note}</p>}
      </div>
      <button className="pill" disabled={busy}>{busy ? 'Проверяем' : 'Подтвердить'} <Disc /></button>
      <div className="code-more">
        {left > 0 ? <span className="muted">Новый код через {left} с</span> : <button type="button" className="link" onClick={resend}>Отправить новый код</button>}
        <button type="button" className="link" onClick={onBack}>Изменить почту</button>
      </div>
    </form>
  );
}
