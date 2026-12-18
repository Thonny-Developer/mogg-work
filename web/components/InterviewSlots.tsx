'use client';

import { useState } from 'react';
import { IoAdd, IoCalendar, IoCheckmarkCircle, IoClose } from 'react-icons/io5';

import { ApiFail, send } from '@/lib/client';
import type { Slot, Thread } from '@/lib/types';

import { Field } from './Field';
import { Chip } from './Filters';

const when = (t: number) =>
  new Date(t).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty', weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const DURATIONS = [30, 45, 60, 90];

/** Поле datetime-local хочет местное время без зоны: «2026-12-20T15:00» */
function localInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function tomorrowAt(hour: number) {
  const d = new Date(Date.now() + 86_400_000);
  d.setHours(hour, 0, 0, 0);
  return localInput(d);
}

/** Время интервью: работодатель предлагает варианты, кандидат выбирает один */
export function InterviewSlots({ thread: t, onChange, onSent }: { thread: Thread; onChange: (slots: Slot[]) => void; onSent: () => void }) {
  const employer = t.role === 'employer';
  const [editing, setEditing] = useState(false);
  const [times, setTimes] = useState(() => [tomorrowAt(11), tomorrowAt(15)]);
  const [minutes, setMinutes] = useState(45);
  const [place, setPlace] = useState(t.slots[0]?.place ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const chosen = t.slots.find((s) => s.chosen);
  const future = t.slots.filter((s) => s.startsAt > Date.now());

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (e) {
      setError(e instanceof ApiFail ? (e.fields.slots ? `${e.message}` : e.message) : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const propose = () =>
    run(async () => {
      const slots = times.filter(Boolean).map((v) => ({ startsAt: new Date(v).toISOString() }));
      const res = await send<{ slots: Slot[] }>('POST', `/applications/${t.id}/slots`, { slots, minutes, place });
      onChange(res.slots);
      setEditing(false);
      onSent();
    });

  const choose = (slot: string) =>
    run(async () => {
      onChange((await send<{ slots: Slot[] }>('POST', `/applications/${t.id}/slots/${slot}/choose`)).slots);
      onSent();
    });

  if (employer && (editing || !t.slots.length)) {
    if (!editing) {
      return t.status === 'rejected' ? null : (
        <button className="pill pill-white" onClick={() => setEditing(true)}>Предложить время интервью <span className="disc" aria-hidden><IoCalendar /></span></button>
      );
    }
    return (
      <form className="card slots-form pop" onSubmit={(e) => { e.preventDefault(); propose(); }}>
        <h2>Время интервью</h2>
        <p className="muted">До пяти вариантов. Кандидат выберет удобный, обоим придёт событие для календаря.</p>
        {times.map((v, i) => (
          <div key={i} className="slot-input">
            <Field label={`Вариант ${i + 1}`} type="datetime-local" value={v} onText={(x) => setTimes(times.map((y, j) => (j === i ? x : y)))} />
            {times.length > 1 && (
              <button type="button" aria-label={`Убрать вариант ${i + 1}`} onClick={() => setTimes(times.filter((_, j) => j !== i))}><IoClose /></button>
            )}
          </div>
        ))}
        {times.length < 5 && (
          <button type="button" className="link" onClick={() => setTimes([...times, tomorrowAt(17)])}><IoAdd aria-hidden /> Ещё вариант</button>
        )}
        <fieldset className="choice">
          <legend>Длительность</legend>
          <div className="chips">{DURATIONS.map((m) => <Chip key={m} label={`${m} мин`} on={minutes === m} onClick={() => setMinutes(m)} />)}</div>
        </fieldset>
        <Field label="Где" maxLength={300} placeholder="Ссылка на звонок или адрес офиса" value={place} onText={setPlace} />
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="apply-line">
          {t.slots.length > 0 && <button type="button" className="link" onClick={() => setEditing(false)}>Отмена</button>}
          <button className="pill" disabled={busy}>{busy ? 'Отправляем' : 'Предложить'}</button>
        </div>
      </form>
    );
  }

  if (!t.slots.length) return null;

  return (
    <section className="card slots" aria-label="Время интервью">
      <h2>{chosen ? 'Интервью назначено' : employer ? 'Ждём выбора кандидата' : 'Выберите время интервью'}</h2>
      {chosen ? (
        <>
          <p className="slot-chosen"><IoCheckmarkCircle aria-hidden /> {when(chosen.startsAt)}, {chosen.minutes} мин</p>
          {chosen.place && <p className="break">Где: {chosen.place}</p>}
          <a href={`/api/applications/${t.id}/interview.ics`} className="link"><IoCalendar aria-hidden /> Добавить в календарь</a>
        </>
      ) : (
        <>
          <p className="muted">Время по Алматы, {t.slots[0]!.minutes} мин{t.slots[0]!.place ? `. Где: ${t.slots[0]!.place}` : ''}</p>
          <div className="slot-list">
            {t.slots.map((s) => {
              const past = s.startsAt <= Date.now();
              return employer || past ? (
                <span key={s.id} className={past ? 'slot slot-past' : 'slot'}>{when(s.startsAt)}</span>
              ) : (
                <button key={s.id} className="slot slot-pick" disabled={busy} onClick={() => choose(s.id)}>{when(s.startsAt)}</button>
              );
            })}
          </div>
          {!employer && !future.length && <p className="muted">Все варианты прошли. Напишите работодателю, чтобы он предложил новые.</p>}
        </>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      {employer && <button className="link" onClick={() => setEditing(true)}>Предложить другое время</button>}
      {!employer && chosen && future.length > 1 && <p className="muted">Передумали? Напишите работодателю в переписке.</p>}
    </section>
  );
}
