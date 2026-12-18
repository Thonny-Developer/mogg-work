import { IoShieldCheckmark } from 'react-icons/io5';

import { LEVELS, levelShort, QUIZ_TITLES } from '@/lib/dict';
import { groupDigits } from '@/lib/format';
import type { Resume, Verified } from '@/lib/types';

import { Avatar } from './Avatar';
import { TelegramButton } from './TelegramButton';

import { Skill } from './ui';

/** Резюме в том виде, в котором его получает работодатель */
export function ResumeSheet({ resume: r, avatar, verified = [], telegram = null }: { resume: Resume; avatar?: string | null; verified?: Verified[]; telegram?: string | null }) {
  const jobs = r.experience.filter((e) => e.role || e.company);
  return (
    <div className="paper">
      <header className={avatar !== undefined ? 'paper-head' : undefined}>
        {avatar !== undefined && <Avatar src={avatar} name={r.name || '?'} size={88} />}
        <div>
        <h3>{r.name || 'Имя не указано'}</h3>
        {r.position && <strong>{r.position}</strong>}
        {r.salary && <strong>от {groupDigits(Number(r.salary) * 1000)} ₸</strong>}
        <p className="muted">{[r.city, r.contact].filter(Boolean).join(', ')}</p>
        {telegram && <TelegramButton username={telegram} />}
        </div>
      </header>
      {r.skills.length > 0 && <ul className="tags">{r.skills.map((s) => <Skill key={s} name={s} />)}</ul>}
      {verified.length > 0 && (
        <ul className="tags verified" aria-label="Подтверждено тестами Mogg Work">
          {verified.map((v) => (
            <li key={v.quiz} className="tag tag-on" title={`Тест Mogg Work, ${v.score}% верных ответов`}>
              <IoShieldCheckmark aria-hidden /> {QUIZ_TITLES[v.quiz] ?? v.quiz} {LEVELS[v.level]} · тест {v.score}%
            </li>
          ))}
        </ul>
      )}
      {r.about && <section><h4>О себе</h4><p>{r.about}</p></section>}
      {jobs.length > 0 && (
        <section>
          <h4>Опыт</h4>
          {jobs.map((e) => (
            <div key={e.id} className="job">
              <strong>{e.role || 'Должность не указана'}</strong>
              <p className="muted">{[e.company, e.period].filter(Boolean).join(', ')}</p>
              {e.details && <p>{e.details}</p>}
            </div>
          ))}
        </section>
      )}
      {r.education && <section><h4>Образование</h4><p>{r.education}</p></section>}
      {!!r.certificates?.length && (
        <section>
          <h4>Сертификаты</h4>
          <ul className="certs">
            {r.certificates.map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong>
                <span className="muted">{[c.issuer, c.year].filter(Boolean).join(', ')}</span>
                {c.file && <a href={`/api/files/${c.file}`} target="_blank" rel="noopener" className="inline">Открыть файл</a>}
              </li>
            ))}
          </ul>
          <p className="muted">Подлинность сертификатов Mogg Work не проверяет.</p>
        </section>
      )}
      {!!r.languages?.length && (
        <section>
          <h4>Языки</h4>
          <ul className="langs">{r.languages.map((l) => <li key={l.name}><span>{l.name}</span><b>{levelShort(l.level)}</b></li>)}</ul>
        </section>
      )}
    </div>
  );
}
