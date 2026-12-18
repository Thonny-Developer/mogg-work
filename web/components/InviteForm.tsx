'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IoArrowUp } from 'react-icons/io5';

import { ApiFail, send } from '@/lib/client';
import { fillTemplate } from '@/lib/templates';
import type { Cv, ReplyTemplate } from '@/lib/types';

import { Chip } from './Filters';
import { Disc } from './ui';

/** Работодатель зовёт кандидата на одну из своих открытых вакансий */
export function InviteForm({ cv, templates }: { cv: Cv; templates: ReplyTemplate[] }) {
  const [vacancies, setVacancies] = useState(cv.vacancies);
  const free = vacancies.filter((v) => !v.application);
  const [picked, setPicked] = useState(free[0]?.id ?? '');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const vacancy = vacancies.find((v) => v.id === picked);

  if (!vacancies.length) {
    return <p className="muted">Чтобы позвать кандидата, опубликуйте вакансию. <Link href="/hire/new" className="link">Новая вакансия</Link></p>;
  }

  const invite = async () => {
    setBusy(true);
    setError('');
    try {
      const { id } = await send<{ id: string }>('POST', `/cv/${cv.id}/invite`, { vacancy: picked, message: text.trim() });
      setVacancies((list) => list.map((v) => (v.id === picked ? { ...v, application: id } : v)));
      setPicked('');
      setText('');
    } catch (e) {
      if (e instanceof ApiFail && e.code === 'already' && e.fields.application) {
        setVacancies((list) => list.map((v) => (v.id === picked ? { ...v, application: e.fields.application! } : v)));
      }
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card invite" onSubmit={(e) => { e.preventDefault(); invite(); }}>
      <h2>Позвать на вакансию</h2>
      <fieldset className="choice">
        <legend>Вакансия</legend>
        <div className="chips">
          {free.map((v) => <Chip key={v.id} label={v.title} on={picked === v.id} onClick={() => setPicked(v.id)} />)}
        </div>
        {!free.length && <p className="muted">На все ваши вакансии кандидат уже откликался или приглашён.</p>}
      </fieldset>
      {vacancies.some((v) => v.application) && (
        <div className="muted">
          Уже в переписке:{' '}
          {vacancies.filter((v) => v.application).map((v, i) => (
            <span key={v.id}>{i > 0 && ', '}<Link href={`/chat/${v.application}`} className="inline">{v.title}</Link></span>
          ))}
        </div>
      )}
      {vacancy && (
        <>
          {templates.length > 0 && (
            <div className="chips">
              {templates.map((t) => (
                <button key={t.id} type="button" className="chip chip-white"
                  onClick={() => setText(fillTemplate(t.body, { name: cv.resume.name, vacancy: vacancy.title, company: vacancy.company }))}>
                  {t.title}
                </button>
              ))}
            </div>
          )}
          <div className="field">
            <label htmlFor="invite-text">Сообщение кандидату</label>
            <textarea id="invite-text" rows={5} maxLength={4000} value={text} placeholder="Расскажите, чем заинтересовало резюме" onChange={(e) => setText(e.target.value)} />
          </div>
          <button className="pill" disabled={busy}>{busy ? 'Отправляем' : 'Пригласить на интервью'} <Disc><IoArrowUp /></Disc></button>
        </>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}
