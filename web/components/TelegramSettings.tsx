'use client';

import { useState } from 'react';
import { IoCheckmarkCircle, IoPaperPlaneOutline } from 'react-icons/io5';

import { send } from '@/lib/client';

type State = { enabled: boolean; linked: boolean; username: string | null; public: boolean };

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
          {state.username ? (
            <p className="tg-verified"><IoCheckmarkCircle aria-hidden /> <span><strong>@{state.username}</strong> подтверждён</span></p>
          ) : (
            <p className="muted">В Telegram не задано имя пользователя, поэтому кнопку «Написать в Telegram» показать нельзя. Задайте имя в настройках Telegram и отправьте боту любое сообщение.</p>
          )}
          <p>Уведомления приходят в Telegram вместе с письмами. Какие именно, решают переключатели выше.</p>
          {state.username && (
            <label className="check">
              <input type="checkbox" checked={state.public} onChange={(e) => {
                const open = e.target.checked;
                setState((s) => ({ ...s, public: open }));
                act(async () => {
                  try {
                    await send('PUT', '/me/telegram/visibility', { open });
                  } catch (err) {
                    setState((s) => ({ ...s, public: !open }));
                    throw err;
                  }
                });
              }} />
              <span><strong>Кнопка «Написать в Telegram»</strong><br /><span className="muted">Появится в вашем резюме и в переписке по откликам. Нажав её, собеседник сразу попадёт в чат с вами.</span></span>
            </label>
          )}
          <button className="link" onClick={() => act(async () => { await send('DELETE', '/me/telegram'); setState({ ...state, linked: false, username: null }); })}>Отключить Telegram</button>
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
          <p>Подтвердите свой Telegram: ответы на отклики и сообщения будут приходить в чат с ботом, а в резюме можно включить кнопку «Написать в Telegram».</p>
          <button className="pill pill-white" onClick={() => act(async () => {
            // Окно открываем сразу: после await браузер может счесть его всплывающим и заблокировать
            const tab = window.open('', '_blank');
            const { url } = await send<{ url: string }>('POST', '/me/telegram/link');
            if (tab) tab.location.href = url;
            else window.location.href = url;
            setWaiting(true);
          })}>Подтвердить Telegram</button>
        </>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
