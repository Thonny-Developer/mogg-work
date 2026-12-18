import Link from 'next/link';
import { type ReactNode, ViewTransition } from 'react';
import { IoArrowForward, IoChatbubbles, IoCheckmark, IoCloseCircle, IoEye, IoPaperPlane } from 'react-icons/io5';

import { FORMATS, STATUSES } from '@/lib/dict';
import { salaryRange } from '@/lib/format';
import type { CompanyBrief, Status, VacancyBrief } from '@/lib/types';

// Знаки вымышленных компаний, те же, что в приложении
const MARKS = [
  'M5 7h14v3H5zM5 14h9v3H5z',
  'M4 17 12 5l8 12h-5l-3-5-3 5z',
  'M12 20C6 17 5 10 12 4c7 6 6 13 0 16zm-1-9v7h2v-7z',
  'M9 4h6v6l4 9H5l4-9z',
  'M12 4a8 8 0 1 0 8 8h-4a4 4 0 1 1-4-4zM16 4h4v4h-4z',
  'M4 9h16l-2 10H6zM9 4h6v3H9z',
  'M5 19 15 5l4 3L9 19zM14 16h5v3h-5z',
  'M3 10q4.500-5 9 0t9 0v4q-4.500 5-9 0t-9 0z',
];

export function Mark({ company, size = 52, dark }: { company: CompanyBrief; size?: number; dark?: boolean }) {
  return (
    <span className={dark ? 'mark mark-dark' : 'mark'} style={{ width: size, height: size }} aria-hidden>
      {company.logo ? (
        <img className="mark-logo" src={company.logo} alt="" width={size} height={size} loading="lazy" decoding="async" />
      ) : (
        <span style={{ background: company.color }}>
          <svg viewBox="0 0 24 24"><path d={MARKS[company.mark] ?? MARKS[0]} /></svg>
        </span>
      )}
    </span>
  );
}

/** Знак «перелетает» из строки списка на страницу вакансии */
export const FlyingMark = ({ id, children }: { id: string; children: ReactNode }) => (
  <ViewTransition name={`mark-${id}`} share="morph" default="none">{children}</ViewTransition>
);

export function VacancyRow({ vacancy: v, extra, href }: { vacancy: VacancyBrief; extra?: ReactNode; href?: string }) {
  return (
    <Link href={href ?? `/vacancies/${v.id}`} className="row">
      <FlyingMark id={v.id}><Mark company={v.company} /></FlyingMark>
      <span className="row-body">
        <strong>{v.title}</strong>
        <span className="row-pay">{salaryRange(v.from, v.to)}</span>
        {extra ?? (
          <span className="row-note">{v.company.name}, {v.format === 'remote' ? FORMATS.remote.toLowerCase() : v.city}</span>
        )}
      </span>
      <IoArrowForward className="row-go" aria-hidden />
    </Link>
  );
}

const STATUS_ICON = { sent: IoPaperPlane, viewed: IoEye, interview: IoChatbubbles, rejected: IoCloseCircle };

export function StatusLine({ status, note }: { status: Status; note?: string }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={`status status-${status}`}>
      <Icon aria-hidden /> {STATUSES[status]} {note && <small>{note}</small>}
    </span>
  );
}

export const Skill = ({ name, matched }: { name: string; matched?: boolean }) => (
  <li className={matched ? 'tag tag-on' : 'tag'}>
    {matched && <IoCheckmark aria-hidden />}
    {name}
    {matched && <span className="sr">, есть в вашем резюме</span>}
  </li>
);

/** Два поля: голубое с главным и чёрная шторка с подробностями. На телефоне одно над другим. */
export function Split({ aside, children, scroll }: { aside: ReactNode; children: ReactNode; scroll?: boolean }) {
  return (
    <main className="split">
      <div className={scroll ? 'sky sky-free' : 'sky'}>{aside}</div>
      <ViewTransition enter="rise" default="none"><div className="sheet">
        <svg className="notch" viewBox="0 0 112 12" aria-hidden><path d="M0 0H112V1C90 1 78 12 56 12S22 1 0 1Z" /></svg>
        {children}
      </div></ViewTransition>
    </main>
  );
}

export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="empty">
    <h2>{title}</h2>
    <p>{text}</p>
    {children}
  </div>
);

export const Disc = ({ children }: { children?: ReactNode }) => <span className="disc" aria-hidden>{children ?? <IoArrowForward />}</span>;
