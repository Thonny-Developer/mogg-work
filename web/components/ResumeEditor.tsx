'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { IoAdd } from 'react-icons/io5';

import { send } from '@/lib/client';
import { COMMON_LANGUAGES, LANGUAGE_LEVELS, resumeProgress, STACKS } from '@/lib/dict';
import { mergeResume } from '@/lib/resumeImport';
import type { Experience, Language, LanguageLevel, Resume, Verified } from '@/lib/types';

import { AvatarPicker } from './AvatarPicker';
import { CertificatesEditor } from './CertificatesEditor';
import { Field } from './Field';
import { Chip } from './Filters';
import { ResumeImport } from './ResumeImport';
import { ResumeSheet } from './ResumeSheet';
import { Disc, Split } from './ui';

type Save = 'saved' | 'saving' | 'failed';

type Share = { open: boolean; shareId: string | null };

export function ResumeEditor({ initial, next, share: initialShare, avatar, verified, telegram }: { initial: Resume; next: string | null; share: Share; avatar: string | null; verified: Verified[]; telegram: string | null }) {
  const [share, setShare] = useState(initialShare);
  const [shareError, setShareError] = useState('');
  const [r, setR] = useState(initial);
  const [save, setSave] = useState<Save>('saved');
  const [attempt, setAttempt] = useState(0);
  const last = useRef(initial);

  // Запись через 0,7 с после последней правки
  useEffect(() => {
    if (r === last.current) return;
    setSave('saving');
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const saved = await send<Share>('PUT', '/me/resume', r);
        last.current = r;
        if (!stale) setShare({ open: saved.open, shareId: saved.shareId });
        if (!stale) setSave('saved');
      } catch {
        if (!stale) setSave('failed');
      }
    }, 700);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [r, attempt]);

  useEffect(() => {
    if (save === 'saved') return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [save]);

  const set = (p: Partial<Resume>) => setR((x) => ({ ...x, ...p }));
  const job = (id: string, p: Partial<Experience>) =>
    setR((x) => ({ ...x, experience: x.experience.map((e) => (e.id === id ? { ...e, ...p } : e)) }));
  const langs = r.languages ?? [];
  const setLang = (i: number, p: Partial<Language>) => set({ languages: langs.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  const progress = resumeProgress(r);
  const ready = !!(r.name.trim() && r.position.trim() && r.contact.trim());

  const toggleOpen = async (open: boolean) => {
    setShareError('');
    try {
      setShare(await send<Share>('PUT', '/me/resume/visibility', { open }));
    } catch (e) {
      setShareError((e as Error).message);
    }
  };

  return (
    <Split
      scroll
      aside={
        <form className="stack-l" onSubmit={(e) => e.preventDefault()}>
          <div>
            <h1 className="big">{progress}%</h1>
            <p><strong>резюме заполнено</strong></p>
            <div className="progress" aria-hidden><i style={{ transform: `translateX(${progress - 100}%)` }} /></div>
            <p className="muted save" role="status">
              {save === 'saved' ? 'Все правки сохранены' : save === 'saving' ? 'Сохраняем' : 'Не удалось сохранить. '}
              {save === 'failed' && <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>Повторить</button>}
            </p>
          </div>
          <AvatarPicker initial={avatar} name={r.name || '?'} />
          <ResumeImport onFound={(found) => setR((x) => mergeResume(x, found))} />
          <div className="card share">
            <label className="check">
              <input type="checkbox" checked={share.open} onChange={(e) => toggleOpen(e.target.checked)} />
              <span><strong>Открытое резюме</strong><br />Работодатели найдут вас в каталоге и смогут позвать первыми. Резюме откроется и по ссылке.</span>
            </label>
            {shareError && <p className="field-error" role="alert">{shareError}</p>}
            {share.shareId && (
              <div className="links">
                <Link href={`/cv/${share.shareId}`} className="link">{share.open ? 'Ссылка на резюме' : 'Как выглядит'}</Link>
                <Link href={`/cv/${share.shareId}?print=1`} className="link">Скачать PDF</Link>
              </div>
            )}
          </div>
          <Field label="Имя и фамилия" autoComplete="name" maxLength={120} value={r.name} onText={(name) => set({ name })} />
          <Field label="Желаемая должность" maxLength={120} placeholder="Например, тестировщик" value={r.position} onText={(position) => set({ position })} />
          <Field label="Почта или телефон" maxLength={160} value={r.contact} onText={(contact) => set({ contact })} />
          <div className="pair">
            <Field label="Город" maxLength={80} value={r.city} onText={(city) => set({ city })} />
            <Field label="Зарплата, тыс. ₸" inputMode="numeric" maxLength={5} value={r.salary} onText={(t) => set({ salary: t.replace(/\D/g, '') })} />
          </div>
          <section>
            <div className="head"><h2>Навыки</h2><Link href="/tests" className="link">Подтвердить тестом</Link></div>
            <div className="chips wrap">
              {STACKS.map((s) => (
                <Chip key={s} label={s} on={r.skills.includes(s)} onClick={() => set({ skills: r.skills.includes(s) ? r.skills.filter((x) => x !== s) : [...r.skills, s] })} />
              ))}
            </div>
          </section>
          <Field area label="О себе" maxLength={2000} value={r.about} onText={(about) => set({ about })} />
          <section>
            <h2>Опыт</h2>
            {r.experience.map((e, i) => (
              <fieldset key={e.id} className="card pop">
                <legend className="sr">Место работы {i + 1}</legend>
                <Field label="Должность" maxLength={120} value={e.role} onText={(role) => job(e.id, { role })} />
                <div className="pair">
                  <Field label="Компания" maxLength={120} value={e.company} onText={(company) => job(e.id, { company })} />
                  <Field label="Период" maxLength={60} placeholder="2023–2025" value={e.period} onText={(period) => job(e.id, { period })} />
                </div>
                <Field area label="Что сделали" maxLength={2000} value={e.details} onText={(details) => job(e.id, { details })} />
                <button type="button" className="link" onClick={() => set({ experience: r.experience.filter((x) => x.id !== e.id) })}>Удалить место работы {i + 1}</button>
              </fieldset>
            ))}
            {r.experience.length < 30 && (
              <button
                type="button" className="pill pill-white"
                onClick={() => set({ experience: [...r.experience, { id: crypto.randomUUID?.() ?? `e${Date.now()}`, role: '', company: '', period: '', details: '' }] })}
              >
                Добавить место работы <Disc><IoAdd /></Disc>
              </button>
            )}
          </section>
          <Field area label="Образование" maxLength={1000} rows={2} value={r.education} onText={(education) => set({ education })} />
          <CertificatesEditor items={r.certificates ?? []} onChange={(certificates) => set({ certificates })} />
          <section>
            <h2>Языки</h2>
            {langs.map((l, i) => (
              <div key={i} className="card lang pop">
                <Field label={`Язык ${i + 1}`} maxLength={40} list="languages" value={l.name} onText={(name) => setLang(i, { name })} />
                <div className="field">
                  <label htmlFor={`level-${i}`}>Уровень</label>
                  <select id={`level-${i}`} value={l.level} onChange={(e) => setLang(i, { level: e.target.value as LanguageLevel })}>
                    {Object.entries(LANGUAGE_LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <button type="button" className="link" onClick={() => set({ languages: langs.filter((_, j) => j !== i) })}>Удалить язык {i + 1}</button>
              </div>
            ))}
            <datalist id="languages">{COMMON_LANGUAGES.map((n) => <option key={n} value={n} />)}</datalist>
            {langs.length < 10 && (
              <button
                type="button" className="pill pill-white"
                onClick={() => set({ languages: [...langs, { name: COMMON_LANGUAGES.find((n) => !langs.some((l) => l.name === n)) ?? '', level: 'B1' }] })}
              >
                Добавить язык <Disc><IoAdd /></Disc>
              </button>
            )}
          </section>
        </form>
      }
    >
      <div className="sticky">
        <h2>Как увидит работодатель</h2>
        <ResumeSheet resume={r} avatar={avatar} verified={verified} telegram={telegram} />
        {next && ready && save === 'saved' && <Link href={next} className="pill pill-sky pop">Вернуться к вакансии <Disc /></Link>}
      </div>
    </Split>
  );
}
