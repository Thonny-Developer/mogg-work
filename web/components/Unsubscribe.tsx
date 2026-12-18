'use client';

import Link from 'next/link';
import { useState } from 'react';

import { send } from '@/lib/client';

import { Disc } from './ui';

const KINDS: Record<string, string> = {
  status: 'об ответах по откликам', messages: 'о новых сообщениях', searches: 'о новых вакансиях по сохранённым поискам', all: 'от Mogg Work',
};

/** Отписка только по нажатию: почтовые сканеры открывают ссылки сами и не должны отписывать человека */
export function Unsubscribe({ t, k }: { t: string; k: string }) {
  const [state, setState] = useState<'ask' | 'busy' | 'done'>('ask');
  const [error, setError] = useState('');
  const what = KINDS[k] ?? KINDS.all;
  const go = async (kind: string) => {
    setState('busy');
    setError('');
    try {
      await send('POST', `/unsubscribe?t=${encodeURIComponent(t)}&k=${encodeURIComponent(kind)}`);
      setState('done');
    } catch (e) {
      setError((e as Error).message);
      setState('ask');
    }
  };
  if (state === 'done') {
    return (
      <div className="auth pop">
        <h1>Готово</h1>
        <p>Письма {what} больше не придут. Включить их снова можно в профиле.</p>
        <Link href="/account" className="pill">В профиль <Disc /></Link>
      </div>
    );
  }
  return (
    <div className="auth">
      <h1>Отписаться?</h1>
      <p>Перестанем присылать письма {what}.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="pill" disabled={state === 'busy'} onClick={() => go(k)}>Отписаться <Disc /></button>
      {k !== 'all' && <button className="link" disabled={state === 'busy'} onClick={() => go('all')}>Отписаться от всех писем</button>}
    </div>
  );
}
