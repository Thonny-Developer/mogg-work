import type { FastifyBaseLogger } from 'fastify';

import { config } from './config.ts';
import type { Sql } from './db.ts';
import { type Letter, type Mailer, noticeLetter } from './mail.ts';

/** Повторное письмо о переписке не раньше, чем через столько минут после прошлого сообщения того же автора */
const QUIET_MINUTES = 10;
const MAX_ITEMS = 8;

const url = (path: string) => `${config.publicUrl}${path}`;

export type NoticeKind = 'status' | 'messages' | 'searches';
/** Ссылка из письма открывает страницу с кнопкой: почтовые сканеры ходят по ссылкам и не должны отписывать сами */
const unsubscribe = (token: string, kind: NoticeKind) => ({
  page: url(`/unsubscribe?t=${token}&k=${kind}`),
  api: url(`/api/unsubscribe?t=${token}&k=${kind}`),
});
const short = (s: string, n = 600) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const pay = (from: number, to: number) => `${from}–${to} тыс. ₸`;

/**
 * Письма уходят в фоне: ответ человеку не ждёт почту и не ломается, если она недоступна.
 * idle() нужен тестам, чтобы дождаться отправки.
 */
export function notifier(sql: Sql, mailer: Mailer | null, log: FastifyBaseLogger) {
  const pending = new Set<Promise<void>>();

  const run = (what: string, job: () => Promise<void>) => {
    const p = job()
      .catch((err) => log.error({ err }, `уведомление не отправлено: ${what}`))
      .finally(() => pending.delete(p));
    pending.add(p);
  };

  const deliver = async (to: string, letter: Letter) => {
    if (!mailer) return log.info({ to, subject: letter.subject }, 'SMTP не настроен, письмо только в журнале');
    await mailer(to, letter);
  };

  type Thread = { email: string; title: string; company: string; vacancy_id: string; token: string; wants: boolean };

  return {
    idle: async () => {
      while (pending.size) await Promise.all([...pending]);
    },

    /** Соискателю: позвали на интервью или отказали. Текст работодателя идёт в письмо. */
    status(applicationId: string, status: 'interview' | 'rejected', message: string, invited = false) {
      run('статус', async () => {
        const [a] = await sql<Thread[]>`
          select u.email, v.title, c.name as company, v.id as vacancy_id, u.unsubscribe_token as token, u.notify_status as wants
          from applications a join users u on u.id = a.user_id
          join vacancies v on v.id = a.vacancy_id join companies c on c.id = v.company_id
          where a.id = ${applicationId}`;
        if (!a?.wants) return;
        const interview = status === 'interview';
        await deliver(a.email, noticeLetter({
          subject: invited
            ? `${a.company} приглашает вас: ${a.title}`
            : interview ? `Приглашение на интервью: ${a.title}` : `Ответ по отклику: ${a.title}`,
          title: invited ? 'Вас нашли по резюме' : interview ? 'Вас зовут на интервью' : 'Работодатель ответил',
          lead: invited
            ? `${a.company} приглашает на вакансию «${a.title}».`
            : interview
              ? `${a.company} приглашает поговорить о вакансии «${a.title}».`
              : `${a.company} не готова продолжить по вакансии «${a.title}».`,
          quote: message ? short(message) : undefined,
          action: { label: 'Открыть переписку', url: url(`/chat/${applicationId}`) },
          footer: 'Письмо пришло, потому что у вас есть отклик на Mogg Work. Ответить можно в переписке на сайте.',
          unsubscribe: unsubscribe(a.token, 'status'),
        }));
      });
    },

    /** Новое сообщение. Подряд идущие сообщения одного автора дают одно письмо. */
    message(messageId: string) {
      run('сообщение', async () => {
        const [m] = await sql<(Thread & { body: string; application_id: string; to_employer: boolean; name: string; quiet: boolean })[]>`
          select m.body, m.application_id, v.title, c.name as company, v.id as vacancy_id,
            m.author_id = a.user_id as to_employer,
            case when m.author_id = a.user_id then owner.email else seeker.email end as email,
            case when m.author_id = a.user_id then owner.unsubscribe_token else seeker.unsubscribe_token end as token,
            case when m.author_id = a.user_id then owner.notify_messages else seeker.notify_messages end as wants,
            coalesce(nullif(a.resume->>'name', ''), 'Кандидат') as name,
            not exists (
              select 1 from messages p where p.application_id = m.application_id and p.author_id = m.author_id and p.id <> m.id
                and p.created_at > m.created_at - make_interval(mins => ${QUIET_MINUTES})
            ) as quiet
          from messages m join applications a on a.id = m.application_id
          join vacancies v on v.id = a.vacancy_id join companies c on c.id = v.company_id
          join users seeker on seeker.id = a.user_id join users owner on owner.id = c.owner_id
          where m.id = ${messageId}`;
        if (!m?.quiet || !m.wants) return;
        const from = m.to_employer ? m.name : m.company;
        await deliver(m.email, noticeLetter({
          subject: `${from}: новое сообщение по вакансии «${m.title}»`,
          title: `Сообщение от ${from}`,
          lead: `Переписка по вакансии «${m.title}».`,
          quote: short(m.body),
          action: { label: 'Ответить', url: url(`/chat/${m.application_id}`) },
          footer: `Следующие сообщения в течение ${QUIET_MINUTES} минут придут без письма.`,
          unsubscribe: unsubscribe(m.token, 'messages'),
        }));
      });
    },

    /** Подписчикам сохранённых поисков, которым подходит новая вакансия */
    searches(vacancyId: string) {
      run('поиск', async () => {
        const rows = await sql<{ email: string; token: string; title: string; company: string; from: number; to: number; city: string }[]>`
          select distinct on (u.id) u.email, u.unsubscribe_token as token, v.title, c.name as company, v.salary_from as from, v.salary_to as to, v.city
          from vacancies v join companies c on c.id = v.company_id
          join saved_searches s on s.user_id <> c.owner_id
            and (cardinality(s.stack) = 0 or v.stack && s.stack)
            and v.salary_to >= s.min
            and (not s.remote or v.format = 'remote')
            and not exists (select 1 from unnest(s.words) w where position(w in v.search) = 0)
          join users u on u.id = s.user_id and u.notify_searches
          where v.id = ${vacancyId} and v.closed_at is null
          limit 5000`;
        for (const r of rows) {
          await deliver(r.email, noticeLetter({
            subject: `Новая вакансия по вашему поиску: ${r.title}`,
            title: 'Появилась подходящая вакансия',
            lead: 'Она подходит под поиск, который вы сохранили.',
            items: [{ title: r.title, note: `${r.company}, ${r.city}, ${pay(r.from, r.to)}`, url: url(`/vacancies/${vacancyId}`) }].slice(0, MAX_ITEMS),
            action: { label: 'Все сохранённые поиски', url: url('/saved') },
            footer: 'Письмо пришло, потому что вы сохранили поиск на Mogg Work.',
            unsubscribe: unsubscribe(r.token, 'searches'),
          }));
        }
      });
    },
  };
}

export type Notifier = ReturnType<typeof notifier>;
