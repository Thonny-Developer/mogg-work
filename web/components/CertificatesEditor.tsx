'use client';

import { useState } from 'react';
import { IoAdd, IoAttach } from 'react-icons/io5';

import { upload } from '@/lib/client';
import { shrinkImage } from '@/lib/image';
import type { Certificate } from '@/lib/types';

import { Field } from './Field';
import { Disc } from './ui';

const MAX_PDF = 3 * 1024 * 1024;

/** Список сертификатов. Файл необязателен: картинки сжимаем в браузере, PDF уходит как есть. */
export function CertificatesEditor({ items, onChange }: { items: Certificate[]; onChange: (items: Certificate[]) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const patch = (id: string, p: Partial<Certificate>) => onChange(items.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const attach = async (id: string, file: File | undefined) => {
    if (!file) return;
    setBusy(id);
    setErrors((e) => ({ ...e, [id]: '' }));
    try {
      const pdf = file.type === 'application/pdf';
      if (pdf && file.size > MAX_PDF) throw new Error('PDF больше 3 МБ. Сожмите его или загрузите картинку.');
      const body = pdf ? file : await shrinkImage(file, 2000);
      const saved = await upload<{ id: string }>('POST', '/me/certificates/files', body);
      patch(id, { file: saved.id });
    } catch (e) {
      setErrors((x) => ({ ...x, [id]: (e as Error).message }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section>
      <h2>Сертификаты</h2>
      {items.map((c, i) => (
        <fieldset key={c.id} className="card pop">
          <legend className="sr">Сертификат {i + 1}</legend>
          <Field label="Название" maxLength={120} placeholder="Например, AWS Cloud Practitioner" value={c.title} onText={(title) => patch(c.id, { title })} />
          <div className="pair">
            <Field label="Кто выдал" maxLength={120} value={c.issuer} onText={(issuer) => patch(c.id, { issuer })} />
            <Field label="Год" inputMode="numeric" maxLength={4} value={c.year} onText={(t) => patch(c.id, { year: t.replace(/\D/g, '') })} />
          </div>
          <div className="cert-file">
            <input
              id={`cert-${c.id}`} type="file" className="sr" accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => { attach(c.id, e.target.files?.[0]); e.target.value = ''; }}
            />
            <label htmlFor={`cert-${c.id}`} className="link"><IoAttach aria-hidden /> {busy === c.id ? 'Загружаем' : c.file ? 'Заменить файл' : 'Прикрепить файл'}</label>
            {c.file && <a href={`/api/files/${c.file}`} target="_blank" rel="noopener" className="link">Открыть</a>}
            {c.file && <button type="button" className="link" onClick={() => patch(c.id, { file: null })}>Открепить</button>}
          </div>
          {errors[c.id] && <p className="field-error" role="alert">{errors[c.id]}</p>}
          <button type="button" className="link" onClick={() => onChange(items.filter((x) => x.id !== c.id))}>Удалить сертификат {i + 1}</button>
        </fieldset>
      ))}
      {items.length < 20 && (
        <button
          type="button" className="pill pill-white"
          onClick={() => onChange([...items, { id: crypto.randomUUID?.() ?? `c${Date.now()}`, title: '', issuer: '', year: '', file: null }])}
        >
          Добавить сертификат <Disc><IoAdd /></Disc>
        </button>
      )}
      <p className="muted">PDF до 3 МБ или фото. Работодатель увидит пометку, что подлинность сертификатов сайт не проверяет.</p>
    </section>
  );
}
