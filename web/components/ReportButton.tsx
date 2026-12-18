'use client';

import { useState } from 'react';
import { IoFlagOutline } from 'react-icons/io5';

import { send } from '@/lib/client';
import { REPORT_REASONS } from '@/lib/dict';

import { Chip } from './Filters';

/** Жалоба модератору. Свёрнута в ссылку, чтобы не отвлекать от главного. */
export function ReportButton({ kind, target }: { kind: 'vacancy' | 'resume' | 'review'; target: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');

  if (state === 'done') return <p className="muted" role="status">Жалоба отправлена. Модератор проверит {{ vacancy: 'вакансию', resume: 'резюме', review: 'отзыв' }[kind]}.</p>;
  if (!open) {
    return <button className="link report-link" onClick={() => setOpen(true)}><IoFlagOutline aria-hidden /> Пожаловаться</button>;
  }

  const submit = async () => {
    setState('busy');
    setError('');
    try {
      await send('POST', '/reports', { kind, target, reason, comment: comment.trim() });
      setState('done');
    } catch (e) {
      setError((e as Error).message);
      setState('idle');
    }
  };

  return (
    <form className="card report" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <fieldset className="choice">
        <legend>Что не так</legend>
        <div className="chips">
          {Object.entries(REPORT_REASONS).map(([k, label]) => <Chip key={k} label={label} on={reason === k} onClick={() => setReason(k)} />)}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="report-comment">Подробности, если нужно</label>
        <textarea id="report-comment" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      <div className="links">
        <button className="pill pill-white" disabled={!reason || state === 'busy'}>{state === 'busy' ? 'Отправляем' : 'Отправить'}</button>
        <button type="button" className="link" onClick={() => setOpen(false)}>Отмена</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}
