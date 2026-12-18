'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { IoAlertCircle, IoArrowUp } from 'react-icons/io5';

import { ApiFail, send } from '@/lib/client';
import { FORMATS, LEVELS, STACKS } from '@/lib/dict';
import { salaryRange } from '@/lib/format';
import type { Format, Level } from '@/lib/types';

import { Field } from './Field';
import { Chip } from './Filters';
import { Disc, Skill, Split } from './ui';

const lines = (t: string) => t.split('\n').map((s) => s.trim()).filter(Boolean);
const digits = (t: string) => t.replace(/\D/g, '');

export type VacancyDraft = {
  company: string; city: string; title: string; from: string; to: string; format: Format; level: Level; stack: string[];
  about: string; tasks: string; needs: string;
};

export const blankVacancy = (company: string, city: string): VacancyDraft => ({
  company, city, title: '', from: '', to: '', format: 'office', level: 'middle', stack: [], about: '', tasks: '', needs: '',
});

/** Новая вакансия или правка существующей, если передан editId */
export function VacancyForm({ initial, editId }: { initial: VacancyDraft; editId?: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [fail, setFail] = useState('');
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);

  // После неудачной отправки фокус уходит к первому полю с ошибкой
  useEffect(() => {
    if (tries) form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus();
  }, [tries]);

  const set = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, ...p }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFail('');
    try {
      const body = { ...f, from: Number(f.from), to: Number(f.to), tasks: lines(f.tasks), needs: lines(f.needs) };
      const { id } = editId
        ? await send<{ id: string }>('PUT', `/vacancies/${editId}`, body)
        : await send<{ id: string }>('POST', '/vacancies', body);
      router.push(`/vacancies/${id}`);
      router.refresh();
    } catch (err) {
      const x = err as ApiFail;
      if (x.status === 401) return router.push(`/login?next=${editId ? `/hire/${editId}/edit` : '/hire/new'}`);
      setErrors(x.fields ?? {});
      setFail(x.message);
      setBusy(false);
      setTries((n) => n + 1);
    }
  };

  const group = <T extends string>(label: string, options: Record<T, string>, value: T, pick: (v: T) => void) => (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="chips wrap">{(Object.keys(options) as T[]).map((k) => <Chip key={k} label={options[k]} on={value === k} onClick={() => pick(k)} />)}</div>
    </fieldset>
  );
  const from = Number(f.from);
  const to = Number(f.to);

  return (
    <Split
      scroll
      aside={
        <form ref={form} className="stack-l" onSubmit={submit} noValidate>
          <h1>{editId ? 'Правка вакансии' : 'Новая вакансия'}</h1>
          <Field label="Компания" maxLength={80} autoComplete="organization" value={f.company} onText={(company) => set({ company })} error={errors.company} />
          <Field label="Должность" maxLength={120} placeholder="Например, iOS-разработчик" value={f.title} onText={(title) => set({ title })} error={errors.title} />
          <div className="pair">
            <Field label="От, тыс. ₸" inputMode="numeric" maxLength={5} value={f.from} onText={(t) => set({ from: digits(t) })} error={errors.from} />
            <Field label="До, тыс. ₸" inputMode="numeric" maxLength={5} value={f.to} onText={(t) => set({ to: digits(t) })} error={errors.to} />
          </div>
          <Field label="Город" maxLength={80} value={f.city} onText={(city) => set({ city })} error={errors.city} />
          {group('Где работать', FORMATS, f.format, (format) => set({ format }))}
          {group('Уровень', LEVELS, f.level, (level) => set({ level }))}
          <fieldset className="choice" tabIndex={-1} data-invalid={errors.stack ? true : undefined}>
            <legend>Стек</legend>
            <div className="chips wrap">
              {STACKS.map((s) => <Chip key={s} label={s} on={f.stack.includes(s)} onClick={() => set({ stack: f.stack.includes(s) ? f.stack.filter((x) => x !== s) : [...f.stack, s] })} />)}
            </div>
            {errors.stack && <p className="field-error"><IoAlertCircle aria-hidden /> {errors.stack}</p>}
          </fieldset>
          <Field area label="О работе" maxLength={2000} value={f.about} onText={(about) => set({ about })} error={errors.about} />
          <Field area label="Что делать" hint="Каждая задача с новой строки" value={f.tasks} onText={(tasks) => set({ tasks })} error={errors.tasks} />
          <Field area label="Что важно" hint="Каждое требование с новой строки" value={f.needs} onText={(needs) => set({ needs })} error={errors.needs} />
          {fail && <p className="field-error" role="alert">{fail}</p>}
          <button className="pill" disabled={busy}>{editId ? 'Сохранить' : 'Опубликовать'} <Disc><IoArrowUp /></Disc></button>
        </form>
      }
    >
      <div className="sticky text preview">
        <p className="preview-note">Так вакансию увидят соискатели</p>
        <h2 className="preview-title">{f.title || 'Должность'}</h2>
        <p className="pay">{from > 0 && to >= from ? salaryRange(from, to) : 'Вилка зарплаты'}</p>
        <p>{[f.company || 'Компания', f.city || 'город', FORMATS[f.format].toLowerCase(), LEVELS[f.level]].join(', ')}</p>
        {f.stack.length > 0 && <ul className="tags">{f.stack.map((s) => <Skill key={s} name={s} />)}</ul>}
        {f.about && <p className="lead">{f.about}</p>}
        {lines(f.tasks).length > 0 && <section><h2>Что делать</h2><ul className="points">{lines(f.tasks).map((t, i) => <li key={i}>{t}</li>)}</ul></section>}
        {lines(f.needs).length > 0 && <section><h2>Что важно</h2><ul className="points">{lines(f.needs).map((t, i) => <li key={i}>{t}</li>)}</ul></section>}
      </div>
    </Split>
  );
}
