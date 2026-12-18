'use client';

import { useRef, useState } from 'react';
import { IoDocumentAttachOutline } from 'react-icons/io5';

import { plural } from '@/lib/format';
import type { Resume } from '@/lib/types';

const MAX = 10 * 1024 * 1024;

/** Заполнить резюме из PDF. Файл никуда не уходит: текст достаётся прямо в браузере. */
export function ResumeImport({ onFound }: { onFound: (found: Partial<Resume>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'busy'>('idle');
  const [found, setFound] = useState<Partial<Resume> | null>(null);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setFound(null);
    if (file.size > MAX) return setError('Файл больше 10 МБ');
    setState('busy');
    try {
      const { parseResume, pdfLines } = await import('@/lib/resumeImport');
      const lines = await pdfLines(file);
      if (lines.length < 3) throw new Error('В PDF нет текста. Похоже, это скан: такие разобрать не получится.');
      const result = parseResume(lines);
      if (!Object.keys(result).length) throw new Error('Не нашли в файле ничего похожего на резюме');
      setFound(result);
    } catch (e) {
      setError(e instanceof Error && e.message && !/pdf|password|invalid/i.test(e.name) ? e.message : 'Не получилось прочитать PDF');
    } finally {
      setState('idle');
      if (input.current) input.current.value = '';
    }
  };

  const summary = found && [
    found.name && 'имя', found.position && 'должность', found.contact && 'контакт', found.city && 'город', found.salary && 'зарплата',
    found.skills?.length && `${found.skills.length} ${plural(found.skills.length, 'навык', 'навыка', 'навыков')}`,
    found.experience?.length && `${found.experience.length} ${plural(found.experience.length, 'место работы', 'места работы', 'мест работы')}`,
    found.about && 'о себе', found.education && 'образование',
    found.languages?.length && `${found.languages.length} ${plural(found.languages.length, 'язык', 'языка', 'языков')}`,
  ].filter(Boolean);

  return (
    <div className="card resume-import">
      {found ? (
        <>
          <p><strong>Нашли в файле:</strong> {summary!.join(', ')}.</p>
          <p className="muted">Заполним только пустые поля, навыки добавим к выбранным. Проверьте результат: разбор может ошибаться.</p>
          <div className="links">
            <button className="pill pill-white" onClick={() => { onFound(found); setFound(null); }}>Заполнить</button>
            <button className="link" onClick={() => setFound(null)}>Отмена</button>
          </div>
        </>
      ) : (
        <>
          <button className="link" disabled={state === 'busy'} onClick={() => input.current?.click()}>
            <IoDocumentAttachOutline aria-hidden /> {state === 'busy' ? 'Читаем файл' : 'Заполнить из PDF'}
          </button>
          <p className="muted">Есть резюме в PDF? Перенесём из него всё, что сможем. Файл не загружается на сервер.</p>
        </>
      )}
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
