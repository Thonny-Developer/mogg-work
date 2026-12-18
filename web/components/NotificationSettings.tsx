'use client';

import { useState } from 'react';

import { send } from '@/lib/client';

type Settings = { status: boolean; messages: boolean; searches: boolean };

const ITEMS: { key: keyof Settings; title: string; text: string }[] = [
  { key: 'status', title: 'Ответы по откликам', text: 'Позвали на интервью, отказали или пригласили по резюме' },
  { key: 'messages', title: 'Новые сообщения', text: 'Одно письмо на серию сообщений, не чаще раза в 10 минут' },
  { key: 'searches', title: 'Сохранённые поиски', text: 'Новые вакансии, подходящие под ваши фильтры' },
];

/** Какие письма присылать. Сохраняется сразу при переключении. */
export function NotificationSettings({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const [error, setError] = useState('');
  const toggle = async (key: keyof Settings) => {
    const next = { ...s, [key]: !s[key] };
    setS(next);
    setError('');
    try {
      setS(await send<Settings>('PUT', '/me/notifications', next));
    } catch (e) {
      setS(s);
      setError((e as Error).message);
    }
  };
  return (
    <fieldset className="notify">
      <legend><h2>Письма на почту</h2></legend>
      {ITEMS.map((i) => (
        <label key={i.key} className="check">
          <input type="checkbox" checked={s[i.key]} onChange={() => toggle(i.key)} />
          <span><strong>{i.title}</strong><br /><span className="muted">{i.text}</span></span>
        </label>
      ))}
      {error && <p className="field-error" role="alert">{error}</p>}
    </fieldset>
  );
}
