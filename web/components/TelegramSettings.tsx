'use client';

import { useState } from 'react';
import { IoPaperPlaneOutline } from 'react-icons/io5';

import { send } from '@/lib/client';

type State = { enabled: boolean; linked: boolean };

/** Привязка Telegram: бот получает одноразовый код из ссылки и запоминает чат */
export function TelegramSettings({ initial }: { initial: State }) {
  const [state, setState] = useState(initial);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');
  if (!state.enabled) return null;

  const act = async (job: () => Promise<void>) => {
    setError('');
    try {
      await job();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="card telegram">
      <h2><IoPaperPlaneOutline aria-hidden /> Telegram</h2>
      {state.linked ? (
        <>
          <p>Уведомления приходят в Telegram вместе с письмами. Какие именно, решают переключатели выше.</p>
          <button className="link" onClick={() => act(async () => { await send('DELETE', '/me/telegram'); setState({ ...state, linked: false }); })}>Отключить</button>
        </>
      ) : waiting ? (
        <>
          <p>В Telegram нажмите «Start» у бота, потом вернитесь сюда.</p>
          <button className="pill pill-white" onClick={() => act(async () => {
            const next = await send<State>('GET', '/me/telegram');
            setState(next);
            if (next.linked) setWaiting(false);
            else setError('Бот пока не получил команду. Ссылка действует 15 минут.');
          })}>Я нажал Start</button>
        </>
      ) : (
        <>
          <p>Ответы на отклики, сообщения и новые вакансии будут приходить в чат с ботом.</p>
          <button className="pill pill-white" onClick={() => act(async () => {
            // Окно открываем сразу: после await браузер может счесть его всплывающим и заблокировать
            const tab = window.open('', '_blank');
            const { url } = await send<{ url: string }>('POST', '/me/telegram/link');
            if (tab) tab.location.href = url;
            else window.location.href = url;
            setWaiting(true);
          })}>Подключить Telegram</button>
        </>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
