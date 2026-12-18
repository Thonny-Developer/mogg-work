'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IoChatbubbles, IoChevronDown } from 'react-icons/io5';

import { send } from '@/lib/client';
import { ago, plural } from '@/lib/format';
import type { Applicant, Status } from '@/lib/types';

import { Avatar } from './Avatar';
import { ResumeSheet } from './ResumeSheet';
import { Disc, StatusLine } from './ui';

/** Открытое резюме становится просмотренным, решение работодателя сразу видит соискатель */
export function Applicants({ initial }: { initial: Applicant[] }) {
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');

  const mark = async (id: string, status: Status) => {
    setError('');
    try {
      const saved = await send<{ status: Status }>('PATCH', `/applications/${id}`, { status });
      setItems((list) => list.map((a) => (a.id === id ? { ...a, status: saved.status } : a)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <>
      {error && <p className="fail" role="alert">{error}</p>}
      <ul className="people">
        {items.map((a) => {
          const on = open === a.id;
          return (
            <li key={a.id}>
              <button
                className="person" aria-expanded={on}
                onClick={() => {
                  setOpen(on ? null : a.id);
                  if (!on && a.status === 'sent') mark(a.id, 'viewed');
                }}
              >
                <Avatar src={a.avatar} name={a.resume.name} size={52} />
                <span className="row-body">
                  <strong>{a.resume.name}</strong>
                  <span className="row-note">{a.resume.position}</span>
                  <span className="person-line">
                    <StatusLine status={a.status} note={a.invited ? 'вы позвали сами' : ago(a.at)} />
                    {a.unread > 0 && <b className="fresh">{a.unread} {plural(a.unread, 'сообщение', 'сообщения', 'сообщений')}</b>}
                  </span>
                </span>
                <IoChevronDown aria-hidden />
              </button>
              <div className="fold" data-open={on} inert={!on}>
                <div>
                  {a.letter && <blockquote className="letter"><strong>Сопроводительное письмо</strong><p>{a.letter}</p></blockquote>}
                  <ResumeSheet resume={a.resume} avatar={a.avatar} verified={a.verified} telegram={a.telegram} />
                  <div className="apply-line">
                    <Link href={`/chat/${a.id}`} className="pill pill-sky">Переписка <Disc><IoChatbubbles /></Disc></Link>
                    {a.status !== 'interview' && <Link href={`/chat/${a.id}?do=interview`} className="link">Пригласить</Link>}
                    {a.status !== 'rejected' && <Link href={`/chat/${a.id}?do=reject`} className="link danger">Отказать</Link>}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
