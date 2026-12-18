'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { IoArrowUp, IoCheckmark, IoClose } from 'react-icons/io5';

import { send } from '@/lib/client';
import { FORMATS } from '@/lib/dict';
import { ago, salaryRange } from '@/lib/format';
import { fillTemplate, KINDS } from '@/lib/templates';
import type { Message, ReplyTemplate, Status, Thread } from '@/lib/types';

import { Avatar } from './Avatar';
import { InterviewSlots } from './InterviewSlots';
import { ResumeSheet } from './ResumeSheet';
import { TelegramButton } from './TelegramButton';
import { Disc, FlyingMark, Mark, Split, StatusLine } from './ui';

export type Mode = 'message' | 'interview' | 'reject';
const POLL_MS = 8000;
const time = (t: number) =>
  new Date(t).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Переписка по отклику. Работодатель отсюда же зовёт на интервью или отказывает, текст можно взять из шаблона. */
export function Chat({ initial, templates, start }: { initial: Thread; templates: ReplyTemplate[]; start: Mode }) {
  const [t, setT] = useState(initial);
  const employer = t.role === 'employer';
  const [mode, setMode] = useState<Mode>(employer ? start : 'message');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showResume, setShowResume] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const count = t.messages.length;

  // Новые сообщения подтягиваются сами, пока вкладка открыта
  useEffect(() => {
    const tick = async () => {
      if (document.hidden) return;
      try {
        const fresh = await send<Thread>('GET', `/applications/${t.id}/thread`);
        setT((old) => (fresh.messages.length !== old.messages.length || fresh.status !== old.status || JSON.stringify(fresh.slots) !== JSON.stringify(old.slots) ? fresh : old));
      } catch {}
    };
    const timer = setInterval(tick, POLL_MS);
    return () => clearInterval(timer);
  }, [t.id]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: count === initial.messages.length ? 'instant' : 'smooth' });
  }, [count, initial.messages.length]);

  const vars = { name: t.resume.name, vacancy: t.vacancy.title, company: t.vacancy.company.name };
  const choices = templates.filter((x) => mode === 'message' || x.kind === mode);
  const decided = (mode === 'interview' && t.status === 'interview') || (mode === 'reject' && t.status === 'rejected');

  const submit = async () => {
    const body = text.trim();
    if (mode === 'message' && !body) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'message') {
        const m = await send<Message>('POST', `/applications/${t.id}/messages`, { body });
        setT((x) => ({ ...x, messages: [...x.messages, m] }));
      } else {
        const status: Status = mode === 'interview' ? 'interview' : 'rejected';
        await send('PATCH', `/applications/${t.id}`, { status, message: body });
        setT(await send<Thread>('GET', `/applications/${t.id}/thread`));
        setMode('message');
      }
      setText('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const v = t.vacancy;
  const label = mode === 'interview' ? (text.trim() ? 'Пригласить и отправить' : 'Пригласить без сообщения')
    : mode === 'reject' ? (text.trim() ? 'Отказать и отправить' : 'Отказать без сообщения') : 'Отправить';

  return (
    <Split
      aside={
        <div className="stack-l">
          <Link href={`/vacancies/${v.id}`} className="company">
            <FlyingMark id={v.id}><Mark company={v.company} size={56} dark /></FlyingMark>
            <span><strong>{v.title}</strong><small>{v.company.name}, {salaryRange(v.from, v.to)}</small></span>
          </Link>
          {employer ? (
            <div className="who-big">
              <Avatar src={t.avatar} name={t.resume.name} size={72} />
              <div>
                <h1>{t.resume.name || 'Кандидат'}</h1>
                <p className="pay">{t.resume.position}</p>
              </div>
            </div>
          ) : (
            <div>
              <h1>{v.company.name}</h1>
              <p className="muted">{v.format === 'remote' ? FORMATS.remote : `${v.city}, ${FORMATS[v.format].toLowerCase()}`}</p>
            </div>
          )}
          {t.telegram && <TelegramButton username={t.telegram} label={employer ? 'Написать кандидату в Telegram' : 'Написать работодателю в Telegram'} />}
          <div className="chat-status">
            <StatusLine status={t.status} note={ago(t.at)} />
            {t.invited && <span className="muted">{employer ? 'Вы позвали кандидата сами' : 'Работодатель нашёл вас по резюме'}</span>}
          </div>
          <InterviewSlots
            thread={t}
            onChange={(slots) => setT((x) => ({ ...x, slots }))}
            onSent={async () => setT(await send<Thread>('GET', `/applications/${t.id}/thread`))}
          />
          {employer ? (
            <>
              <button className="pill pill-white" aria-expanded={showResume} onClick={() => setShowResume((x) => !x)}>
                {showResume ? 'Скрыть резюме' : 'Показать резюме'} <Disc />
              </button>
              {showResume && <div className="pop"><ResumeSheet resume={t.resume} avatar={t.avatar} telegram={t.telegram} /></div>}
              <Link href={`/hire/${v.id}`} className="link">Все отклики на вакансию</Link>
            </>
          ) : (
            <Link href="/applications" className="link">Все ваши отклики</Link>
          )}
        </div>
      }
    >
      <h2>Переписка</h2>
      <div className="chat" aria-live="polite">
        {t.messages.length ? (
          t.messages.map((m) => (
            <div key={m.id} className={m.mine ? 'bubble bubble-mine' : 'bubble'}>
              <p>{m.body}</p>
              <time dateTime={new Date(m.at).toISOString()}>{time(m.at)}</time>
            </div>
          ))
        ) : (
          <p className="muted chat-empty">
            {employer ? 'Сообщений пока нет. Напишите первым или выберите шаблон.' : 'Сообщений пока нет. Можно написать работодателю первым.'}
          </p>
        )}
        <div ref={end} />
      </div>

      <form className="apply composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {employer && (
          <div className="modes modes-3" role="group" aria-label="Что отправить">
            {(['message', 'interview', 'reject'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setError(''); }}>
                {m === 'message' ? 'Сообщение' : m === 'interview' ? 'Пригласить' : 'Отказать'}
              </button>
            ))}
          </div>
        )}
        {employer && choices.length > 0 && (
          <div className="chips templates" aria-label="Шаблоны">
            {choices.map((x) => (
              <button key={x.id} type="button" className="chip" onClick={() => setText(fillTemplate(x.body, vars))} title={KINDS[x.kind]}>
                {x.title}
              </button>
            ))}
            <Link href="/hire/templates" className="chip chip-ghost">Шаблоны</Link>
          </div>
        )}
        {decided && <p className="apply-text"><IoCheckmark aria-hidden /> Уже {mode === 'interview' ? 'приглашён' : 'отказано'}. Текст уйдёт ещё раз.</p>}
        <label className="sr" htmlFor="reply">Текст сообщения</label>
        <textarea
          id="reply" className="reply" rows={mode === 'message' ? 2 : 5} maxLength={4000} value={text}
          placeholder={mode === 'reject' ? 'Объясните отказ или выберите шаблон' : mode === 'interview' ? 'Предложите время созвона' : 'Сообщение'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
          }}
        />
        <div className="apply-line">
          {mode !== 'message' && <button type="button" className="link" onClick={() => setMode('message')}><IoClose aria-hidden /> Отмена</button>}
          <button className={mode === 'reject' ? 'pill pill-coral' : 'pill pill-sky'} disabled={busy || (mode === 'message' && !text.trim())}>
            {busy ? 'Отправляем' : label} <Disc><IoArrowUp /></Disc>
          </button>
        </div>
        {error && <p className="fail" role="alert">{error}</p>}
      </form>
    </Split>
  );
}
