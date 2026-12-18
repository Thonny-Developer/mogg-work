'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

import { ApiFail, send, upload } from '@/lib/client';
import { shrinkImage } from '@/lib/image';
import type { MyCompany } from '@/lib/types';

import { Field } from './Field';
import { Mark } from './ui';

/** Карточка компании: логотип и сведения, которые видят соискатели */
export function CompanyEditor({ initial }: { initial: MyCompany }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'logo'>('idle');
  const set = (p: Partial<MyCompany>) => { setC((x) => ({ ...x, ...p })); setState('idle'); };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setState('saving');
    setErrors({});
    try {
      await send('PUT', `/me/companies/${c.id}`, { field: c.field, city: c.city, people: c.people, founded: c.founded, about: c.about });
      setState('saved');
      router.refresh();
    } catch (err) {
      const x = err as ApiFail;
      setErrors(Object.keys(x.fields).length ? x.fields : { about: x.message });
      setState('idle');
    }
  };

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setState('logo');
    setErrors({});
    try {
      const { logo } = await upload<{ logo: string }>('PUT', `/me/companies/${c.id}/logo`, await shrinkImage(file, 320, true));
      setC((x) => ({ ...x, logo }));
      router.refresh();
    } catch (err) {
      setErrors({ logo: (err as Error).message });
    } finally {
      setState('idle');
    }
  };

  const dropLogo = async () => {
    try {
      await send('DELETE', `/me/companies/${c.id}/logo`);
      setC((x) => ({ ...x, logo: null }));
      router.refresh();
    } catch (err) {
      setErrors({ logo: (err as Error).message });
    }
  };

  return (
    <form className="card company-card" onSubmit={save} noValidate>
      <div className="avatar-picker">
        <Mark company={c} size={88} dark />
        <div>
          <h2>{c.name}</h2>
          <input id={`logo-${c.id}`} type="file" className="sr" accept="image/jpeg,image/png,image/webp" onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = ''; }} />
          <label htmlFor={`logo-${c.id}`} className="link">{state === 'logo' ? 'Загружаем' : c.logo ? 'Сменить логотип' : 'Загрузить логотип'}</label>
          {c.logo && <button type="button" className="link" onClick={dropLogo}>Убрать</button>}
          {errors.logo && <p className="field-error" role="alert">{errors.logo}</p>}
        </div>
      </div>
      <div className="pair">
        <Field label="Сфера" maxLength={80} placeholder="Например, платежи" value={c.field} onText={(field) => set({ field })} error={errors.field} />
        <Field label="Город офиса" maxLength={80} value={c.city} onText={(city) => set({ city })} error={errors.city} />
      </div>
      <div className="pair">
        <Field label="Сотрудников" inputMode="numeric" maxLength={7} value={c.people} onText={(t) => set({ people: t.replace(/\D/g, '') })} error={errors.people} />
        <Field label="Год основания" inputMode="numeric" maxLength={4} value={c.founded} onText={(t) => set({ founded: t.replace(/\D/g, '') })} error={errors.founded} />
      </div>
      <Field area label="О компании" maxLength={2000} rows={5} value={c.about} onText={(about) => set({ about })} error={errors.about} hint="Чем занимаетесь, как устроена команда, чем вы интересны" />
      <div className="apply-line">
        <span className="muted" role="status">{state === 'saved' ? 'Сохранено' : ''}</span>
        <button className="pill" disabled={state === 'saving'}>{state === 'saving' ? 'Сохраняем' : 'Сохранить'}</button>
      </div>
    </form>
  );
}
