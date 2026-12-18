import { levelShort } from '@/lib/dict';
import { groupDigits } from '@/lib/format';
import type { Resume } from '@/lib/types';

import { Skill } from './ui';

/** Резюме в том виде, в котором его получает работодатель */
export function ResumeSheet({ resume: r }: { resume: Resume }) {
  const jobs = r.experience.filter((e) => e.role || e.company);
  return (
    <div className="paper">
      <header>
        <h3>{r.name || 'Имя не указано'}</h3>
        {r.position && <strong>{r.position}</strong>}
        {r.salary && <strong>от {groupDigits(Number(r.salary) * 1000)} ₸</strong>}
        <p className="muted">{[r.city, r.contact].filter(Boolean).join(', ')}</p>
      </header>
      {r.skills.length > 0 && <ul className="tags">{r.skills.map((s) => <Skill key={s} name={s} />)}</ul>}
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
      {!!r.languages?.length && (
        <section>
          <h4>Языки</h4>
          <ul className="langs">{r.languages.map((l) => <li key={l.name}><span>{l.name}</span><b>{levelShort(l.level)}</b></li>)}</ul>
        </section>
      )}
    </div>
  );
}
