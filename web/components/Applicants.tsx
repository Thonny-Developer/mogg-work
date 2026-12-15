'use client';

import { useState } from 'react';
import { IoChevronDown } from 'react-icons/io5';

import { send } from '@/lib/client';
import { ago } from '@/lib/format';
import type { Applicant, Status } from '@/lib/types';

import { ResumeSheet } from './ResumeSheet';
import { StatusLine } from './ui';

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
                <span className="row-body">
                  <strong>{a.resume.name}</strong>
                  <span className="row-note">{a.resume.position}</span>
                  <StatusLine status={a.status} note={ago(a.at)} />
                </span>
                <IoChevronDown aria-hidden />
              </button>
              <div className="fold" data-open={on} inert={!on}>
                <div>
                  <ResumeSheet resume={a.resume} />
                  <div className="apply-line">
                    <button className="pill pill-sky" disabled={a.status === 'interview'} onClick={() => mark(a.id, 'interview')}>
                      {a.status === 'interview' ? 'Приглашён на интервью' : 'Пригласить на интервью'}
                    </button>
                    {a.status !== 'rejected' && <button className="link danger" onClick={() => mark(a.id, 'rejected')}>Отказать</button>}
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
