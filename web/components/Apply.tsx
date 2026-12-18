'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { IoArrowUp, IoCreate } from 'react-icons/io5';

import { ApiFail, send } from '@/lib/client';
import { ago } from '@/lib/format';
import type { Vacancy } from '@/lib/types';

import { Disc, StatusLine } from './ui';

/** Отклик, его статус или управление своей вакансией */
export function Apply({ vacancy: v, signedIn }: { vacancy: Vacancy; signedIn: boolean }) {
  const router = useRouter();
  const [application, setApplication] = useState(v.application);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needResume, setNeedResume] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [writing, setWriting] = useState(false);
  const [letter, setLetter] = useState('');

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await job();
    } catch (e) {
      if (e instanceof ApiFail && e.status === 401) return router.push(`/login?next=/vacancies/${v.id}`);
      if (e instanceof ApiFail && e.code === 'resume_incomplete') setNeedResume(true);
      else setError(e instanceof Error ? e.message : 'Не получилось');
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (v.closed && !application) body = <p className="apply-text">Вакансия закрыта</p>;
  else if (v.mine) {
    body = confirming ? (
      <div className="apply-line">
        <p className="apply-text">Снять вакансию с публикации?</p>
        <button className="link" onClick={() => setConfirming(false)}>Оставить</button>
        <button
          className="link danger" disabled={busy}
          onClick={() => run(async () => {
            await send('DELETE', `/vacancies/${v.id}`);
            router.push('/hire');
            router.refresh();
          })}
        >
          Снять
        </button>
      </div>
    ) : (
      <div className="apply-line">
        <Link href={`/hire/${v.id}`} className="pill pill-sky">Отклики <Disc /></Link>
        <Link href={`/hire/${v.id}/edit`} className="link">Изменить</Link>
        <button className="link" onClick={() => setConfirming(true)}>Снять с публикации</button>
      </div>
    );
  } else if (application) {
    body = (
      <div className="apply-line pop" role="status">
        <div><p className="apply-text">Ваш отклик</p><StatusLine status={application.status} note={ago(application.at)} /></div>
        <Link href={`/chat/${application.id}`} className="link">Переписка</Link>
        {application.status !== 'rejected' && (
          <button
            className="link" disabled={busy}
            onClick={() => run(async () => {
              await send('DELETE', `/me/applications/${application.id}`);
              setApplication(null);
            })}
          >
            Отозвать
          </button>
        )}
      </div>
    );
  } else if (needResume) {
    body = (
      <div role="status">
        <p className="apply-text">Добавьте в резюме имя, должность и контакт, тогда отклик уйдёт.</p>
        <Link href={`/resume?next=/vacancies/${v.id}`} className="pill pill-sky">Заполнить резюме <Disc><IoCreate /></Disc></Link>
      </div>
    );
  } else if (!signedIn) {
    body = <Link href={`/login?next=/vacancies/${v.id}`} className="pill pill-sky">Войти и откликнуться <Disc /></Link>;
  } else {
    const apply = () =>
      run(async () => setApplication(await send<NonNullable<Vacancy['application']>>('POST', `/vacancies/${v.id}/apply`, { letter: letter.trim() })));
    body = (
      <div className="apply-form">
        {writing ? (
          <div className="pop">
            <label className="apply-text" htmlFor="letter">Сопроводительное письмо</label>
            <textarea
              id="letter" className="reply" rows={5} maxLength={4000} value={letter} autoFocus
              placeholder="Почему вам интересна эта работа и чем вы будете полезны"
              onChange={(e) => setLetter(e.target.value)}
            />
          </div>
        ) : (
          <button className="link" onClick={() => setWriting(true)}>Добавить сопроводительное письмо</button>
        )}
        <button className="pill pill-sky" disabled={busy} onClick={apply}>
          {busy ? 'Отправляем' : letter.trim() ? 'Откликнуться с письмом' : 'Откликнуться'} <Disc><IoArrowUp /></Disc>
        </button>
      </div>
    );
  }
  return <div className="apply">{body}{error && <p className="fail" role="alert">{error}</p>}</div>;
}
