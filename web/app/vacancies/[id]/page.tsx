import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { IoCalendar, IoChevronForward, IoNavigate, IoTrendingUp } from 'react-icons/io5';

import { Apply } from '@/components/Apply';
import { ReportButton } from '@/components/ReportButton';
import { SaveVacancy } from '@/components/SaveVacancy';
import { FlyingMark, Mark, Skill, Split, VacancyRow } from '@/components/ui';
import { FORMATS, LEVELS } from '@/lib/dict';
import { ago, salaryRange } from '@/lib/format';
import { getUser, load } from '@/lib/server';
import type { Resume, Vacancy, VacancyBrief } from '@/lib/types';

type Props = { params: Promise<{ id: string }> };
const get = cache((id: string) => load<Vacancy>(`/vacancies/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await get((await params).id);
  return { title: `${v.title}, ${v.company.name}`, description: `${salaryRange(v.from, v.to)}. ${v.about}` };
}

export default async function VacancyPage({ params }: Props) {
  const { id } = await params;
  const [v, user, similar] = await Promise.all([
    get(id), getUser(), load<{ items: VacancyBrief[] }>(`/vacancies/${encodeURIComponent(id)}/similar`),
  ]);
  const skills = user ? ((await load<{ resume: Resume | null }>('/me/resume')).resume?.skills ?? []) : [];
  const matched = v.stack.filter((s) => skills.includes(s)).length;

  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>{v.title}</h1>
          <p className="pay">{salaryRange(v.from, v.to)}</p>
          <Link href={`/companies/${v.company.id}`} className="company">
            <FlyingMark id={v.id}><Mark company={v.company} size={56} dark /></FlyingMark>
            <span><strong>{v.company.name}</strong><small>{v.company.field || 'Работодатель'}</small></span>
            <IoChevronForward aria-hidden />
          </Link>
          <ul className="facts">
            <li><IoNavigate aria-hidden /> {v.city}, {FORMATS[v.format].toLowerCase()}</li>
            <li><IoTrendingUp aria-hidden /> Уровень {LEVELS[v.level]}</li>
            <li><IoCalendar aria-hidden /> Опубликована {ago(v.postedAt)}</li>
          </ul>
          <ul className="tags">{v.stack.map((s) => <Skill key={s} name={s} matched={skills.includes(s)} />)}</ul>
          {skills.length > 0 && !v.mine && (
            <p className="muted">{matched ? `В вашем резюме есть ${matched} из ${v.stack.length}` : 'Этих навыков пока нет в вашем резюме'}</p>
          )}
          {user && !v.mine && <SaveVacancy id={v.id} initial={v.saved} />}
          {v.blocked && <p className="notice" role="note">{v.blocked}</p>}
        </div>
      }
    >
      <article className="text">
        <p className="lead">{v.about}</p>
        <Points title="Что делать" items={v.tasks} />
        <Points title="Что важно" items={v.needs} />
      </article>
      <Apply vacancy={v} signedIn={!!user} />
      {user && !v.mine && !v.closed && <ReportButton kind="vacancy" target={v.id} />}
      {similar.items.length > 0 && (
        <section className="similar">
          <h2>Похожие вакансии</h2>
          <div className="rows">{similar.items.map((x) => <VacancyRow key={x.id} vacancy={x} />)}</div>
        </section>
      )}
    </Split>
  );
}

const Points = ({ title, items }: { title: string; items: string[] }) =>
  items.length ? <section><h2>{title}</h2><ul className="points">{items.map((t) => <li key={t}>{t}</li>)}</ul></section> : null;
