'use client';

import { useState } from 'react';
import { IoStar, IoStarOutline } from 'react-icons/io5';

import { ApiFail, send } from '@/lib/client';
import { ago, plural } from '@/lib/format';
import type { CompanyReview, CompanyReviews as Data } from '@/lib/types';

import { ReportButton } from './ReportButton';

const Stars = ({ value, label }: { value: number; label?: string }) => (
  <span className="stars" role="img" aria-label={label ?? `Оценка ${value} из 5`}>
    {[1, 2, 3, 4, 5].map((n) => (n <= Math.round(value) ? <IoStar key={n} aria-hidden /> : <IoStarOutline key={n} aria-hidden />))}
  </span>
);

export function CompanyReviews({ company, initial, signedIn }: { company: string; initial: Data; signedIn: boolean }) {
  const [data, setData] = useState(initial);
  const mine = data.items.find((r) => r.mine);
  const [editing, setEditing] = useState(false);

  const reload = async () => setData(await send<Data>('GET', `/companies/${company}/reviews`));

  return (
    <section className="reviews" id="reviews">
      <div className="head">
        <h2>Отзывы</h2>
        {data.count > 0 && data.rating !== null && (
          <span className="reviews-score"><Stars value={data.rating} label={`Средняя оценка ${data.rating} из 5`} /> {data.rating.toFixed(1)} · {data.count} {plural(data.count, 'отзыв', 'отзыва', 'отзывов')}</span>
        )}
      </div>
      <p className="muted reviews-note">Отзыв оставляют только те, кого компания звала на интервью. Имя автора не видно никому.</p>

      {data.canReview && (!mine || editing) && (
        <ReviewForm company={company} initial={mine} onSaved={async () => { setEditing(false); await reload(); }} onCancel={mine ? () => setEditing(false) : undefined} />
      )}

      {data.items.length ? (
        <ul className="review-list">
          {data.items.map((r) => (
            <li key={r.id} className="review">
              <div className="review-top"><Stars value={r.rating} /><small>{r.mine ? 'Ваш отзыв · ' : ''}{ago(r.at)}</small></div>
              {r.pros && <p><strong>Понравилось.</strong> {r.pros}</p>}
              {r.cons && <p><strong>Не понравилось.</strong> {r.cons}</p>}
              {data.owner ? <ReplyBox review={r} /> : r.reply && <blockquote className="review-reply"><strong>Ответ компании.</strong> {r.reply}</blockquote>}
              {r.mine && !editing && (
                <div className="links">
                  <button className="link" onClick={() => setEditing(true)}>Изменить</button>
                  <button className="link danger" onClick={async () => { await send('DELETE', `/companies/${company}/reviews`); await reload(); }}>Удалить</button>
                </div>
              )}
              {signedIn && !r.mine && <ReportButton kind="review" target={r.id} />}
            </li>
          ))}
        </ul>
      ) : (
        !data.canReview && <p className="apply-text">Отзывов пока нет</p>
      )}
    </section>
  );
}

function ReviewForm({ company, initial, onSaved, onCancel }: { company: string; initial?: CompanyReview; onSaved: () => void; onCancel?: () => void }) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [pros, setPros] = useState(initial?.pros ?? '');
  const [cons, setCons] = useState(initial?.cons ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await send('PUT', `/companies/${company}/reviews`, { rating, pros: pros.trim(), cons: cons.trim() });
      onSaved();
    } catch (e) {
      setError(e instanceof ApiFail ? Object.values(e.fields)[0] ?? e.message : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="card review-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <h3>{initial ? 'Ваш отзыв' : 'Как прошло общение с компанией?'}</h3>
      <fieldset className="rate">
        <legend>Оценка</legend>
        <div>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={`${n} из 5`} aria-pressed={rating === n} onClick={() => setRating(n)}>
              {n <= rating ? <IoStar aria-hidden /> : <IoStarOutline aria-hidden />}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="review-pros">Что понравилось</label>
        <textarea id="review-pros" rows={3} maxLength={2000} value={pros} onChange={(e) => setPros(e.target.value)} placeholder="Например, быстро ответили и честно рассказали про задачи" />
      </div>
      <div className="field">
        <label htmlFor="review-cons">Что не понравилось</label>
        <textarea id="review-cons" rows={3} maxLength={2000} value={cons} onChange={(e) => setCons(e.target.value)} />
      </div>
      <div className="links">
        <button className="pill pill-white" disabled={busy || !rating || (!pros.trim() && !cons.trim())}>{busy ? 'Сохраняем' : 'Опубликовать'}</button>
        {onCancel && <button type="button" className="link" onClick={onCancel}>Отмена</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}

/** Компания отвечает под отзывом. Ответ видят все. */
function ReplyBox({ review }: { review: CompanyReview }) {
  const [text, setText] = useState(review.reply);
  const [saved, setSaved] = useState(review.reply);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  if (!open) {
    return (
      <div>
        {saved && <blockquote className="review-reply"><strong>Ваш ответ.</strong> {saved}</blockquote>}
        <button className="link" onClick={() => setOpen(true)}>{saved ? 'Изменить ответ' : 'Ответить'}</button>
      </div>
    );
  }
  return (
    <form className="review-reply-form" onSubmit={async (e) => {
      e.preventDefault();
      setError('');
      try {
        await send('PUT', `/reviews/${review.id}/reply`, { body: text.trim() });
        setSaved(text.trim());
        setOpen(false);
      } catch (err) {
        setError((err as Error).message);
      }
    }}>
      <label className="sr" htmlFor={`reply-${review.id}`}>Ответ компании</label>
      <textarea id={`reply-${review.id}`} rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="links">
        <button className="pill pill-white">Сохранить</button>
        <button type="button" className="link" onClick={() => setOpen(false)}>Отмена</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}
