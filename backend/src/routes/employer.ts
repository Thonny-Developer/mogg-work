import type { FastifyInstance } from 'fastify';

import { avatarUrl, requireUser } from '../auth.ts';
import { companyLook } from '../companyLook.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import type { Notifier } from '../notify.ts';
import { CompanyProfile, NewVacancy, StatusChange, Template, Uuid } from '../schemas.ts';
import { publicTelegram } from '../telegram.ts';
import { verifiedSql } from './quizzes.ts';
import { listColumns } from './vacancies.ts';

const writes = { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } };
const STAT_DAYS = 14;
const MAX_TEMPLATES = 50;

/** Готовые шаблоны. {имя}, {вакансия} и {компания} сайт подставляет перед отправкой. */
const DEFAULT_TEMPLATES = [
  {
    kind: 'interview', title: 'Приглашение на интервью',
    body: 'Здравствуйте, {имя}! Спасибо за отклик на вакансию «{вакансия}». Хотим познакомиться и рассказать о работе подробнее. Когда вам удобно созвониться на 30–40 минут на этой неделе?',
  },
  {
    kind: 'reject', title: 'Выбрали другого кандидата',
    body: 'Здравствуйте, {имя}! Спасибо за интерес к вакансии «{вакансия}» и за время, которое вы потратили на отклик. Мы выбрали кандидата, чей опыт ближе к нашим задачам. Сохраним ваше резюме и напишем, если появится подходящая роль.',
  },
  {
    kind: 'reject', title: 'Нужно больше опыта',
    body: 'Здравствуйте, {имя}! Спасибо за отклик на вакансию «{вакансия}». Сейчас нам нужен человек с большим опытом в похожих задачах, поэтому продолжить не готовы. Будем рады вашему отклику на другие наши вакансии.',
  },
  {
    kind: 'message', title: 'Уточнить детали',
    body: 'Здравствуйте, {имя}! Спасибо за отклик. Подскажите, пожалуйста, когда вы готовы выйти на работу и какой формат вам удобнее: офис, гибрид или удалённо?',
  },
] as const;

export function employerRoutes(app: FastifyInstance, sql: Sql, notify: Notifier) {
  app.get('/me/vacancies', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select ${listColumns(sql)}, n.total as applications, n.fresh, n.unread,
        (select coalesce(sum(w.n), 0)::int from vacancy_views w where w.vacancy_id = v.id) as views
      from vacancies v join companies c on c.id = v.company_id
      cross join lateral (
        select count(*)::int as total, (count(*) filter (where status = 'sent'))::int as fresh,
          coalesce(sum((select count(*) from messages m where m.application_id = a.id and m.author_id = a.user_id and m.created_at > a.employer_seen_at)), 0)::int as unread
        from applications a where a.vacancy_id = v.id
      ) n
      where c.owner_id = ${user.id} and v.closed_at is null
      order by n.fresh + n.unread desc, v.posted_at desc limit 300`;
    return { items };
  });

  app.post('/vacancies', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const v = parse(NewVacancy, req.body);
    const { color, mark } = companyLook(v.company);
    const search = [v.title, v.company, v.city, ...v.stack].join(' ').toLowerCase();
    const [created] = await sql.begin(async (tx) => {
      const [company] = await tx<{ id: string }[]>`
        insert into companies (owner_id, name, city, color, mark) values (${user.id}, ${v.company}, ${v.city}, ${color}, ${mark})
        on conflict (owner_id, name) do update set name = excluded.name returning id`;
      return tx<{ id: string }[]>`
        insert into vacancies (company_id, title, salary_from, salary_to, city, format, level, stack, about, tasks, needs, search)
        values (${company!.id}, ${v.title}, ${v.from}, ${v.to}, ${v.city}, ${v.format}, ${v.level}, ${v.stack}, ${v.about},
                ${v.tasks}, ${v.needs}, ${search})
        returning id`;
    });
    notify.searches(created!.id);
    return reply.code(201).send({ id: created!.id });
  });

  /** Правка открытой вакансии. Отклики остаются, соискатели видят новый текст. */
  app.put<{ Params: { id: string } }>('/vacancies/:id', writes, async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const v = parse(NewVacancy, req.body);
    const search = [v.title, v.company, v.city, ...v.stack].join(' ').toLowerCase();
    const updated = await sql.begin(async (tx) => {
      const [own] = await tx`
        select v.id from vacancies v join companies c on c.id = v.company_id
        where v.id = ${id} and c.owner_id = ${user.id} and v.closed_at is null for update of v`;
      if (!own) return null;
      const { color, mark } = companyLook(v.company);
      const [company] = await tx<{ id: string }[]>`
        insert into companies (owner_id, name, city, color, mark) values (${user.id}, ${v.company}, ${v.city}, ${color}, ${mark})
        on conflict (owner_id, name) do update set name = excluded.name returning id`;
      return tx`
        update vacancies set company_id = ${company!.id}, title = ${v.title}, salary_from = ${v.from}, salary_to = ${v.to},
          city = ${v.city}, format = ${v.format}, level = ${v.level}, stack = ${v.stack}, about = ${v.about},
          tasks = ${v.tasks}, needs = ${v.needs}, search = ${search}
        where id = ${id} returning id`;
    });
    if (!updated) throw notFound('Среди ваших открытых вакансий такой нет');
    return { id };
  });

  app.delete<{ Params: { id: string } }>('/vacancies/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const [closed] = await sql`
      update vacancies v set closed_at = now() from companies c
      where v.id = ${parse(Uuid, req.params.id)} and c.id = v.company_id and c.owner_id = ${user.id} and v.closed_at is null
      returning v.id`;
    if (!closed) throw notFound('Среди ваших вакансий такой нет');
    return reply.code(204).send();
  });

  app.get<{ Params: { id: string } }>('/me/vacancies/:id/applications', async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const [vacancy] = await sql`
      select ${listColumns(sql)} from vacancies v join companies c on c.id = v.company_id
      where v.id = ${id} and c.owner_id = ${user.id}`;
    if (!vacancy) throw notFound('Среди ваших вакансий такой нет');
    const [items, days] = await Promise.all([
      sql`
        select a.id, a.status, a.invited, a.letter, a.resume, ${avatarUrl(sql, 'u')} as avatar, ${verifiedSql(sql, 'a.user_id')} as verified, ${publicTelegram(sql, 'u')} as telegram,
          floor(extract(epoch from a.created_at) * 1000)::float8 as at,
          (select count(*)::int from messages m where m.application_id = a.id and m.author_id = a.user_id and m.created_at > a.employer_seen_at) as unread
        from applications a join users u on u.id = a.user_id where a.vacancy_id = ${id} order by a.created_at desc limit 500`,
      // Последние две недели по дням, пустые дни нулями
      sql<{ n: number }[]>`
        select coalesce(w.n, 0)::int as n
        from generate_series(0, ${STAT_DAYS - 1}) g(i)
        left join vacancy_views w on w.vacancy_id = ${id}
          and w.day = (now() at time zone 'Asia/Almaty')::date - (${STAT_DAYS - 1} - g.i)
        order by g.i`,
    ]);
    const [total] = await sql<{ n: number }[]>`select coalesce(sum(n), 0)::int as n from vacancy_views where vacancy_id = ${id}`;
    return { vacancy, items, views: { total: total!.n, days: days.map((d) => d.n) } };
  });

  /** Решение по отклику. Текст, если он есть, уходит в переписку и в письмо соискателю. */
  app.patch<{ Params: { id: string } }>('/applications/:id', writes, async (req) => {
    const user = await requireUser(sql, req);
    const { status, message } = parse(StatusChange, req.body);
    const id = parse(Uuid, req.params.id);
    const row = await sql.begin(async (tx) => {
      // «Просмотрен» ставится только новым откликам и не отменяет принятое решение
      const [r] = await tx<{ id: string; status: string; before: string }[]>`
        update applications a
        set status = case when ${status} = 'viewed' and a.status <> 'sent' then a.status else ${status} end,
            updated_at = now(), employer_seen_at = now()
        from vacancies v join companies c on c.id = v.company_id,
          (select status from applications where id = ${id}) old
        where a.id = ${id} and v.id = a.vacancy_id and c.owner_id = ${user.id}
        returning a.id, a.status, old.status as before`;
      if (r && message) await tx`insert into messages (application_id, author_id, body) values (${id}, ${user.id}, ${message})`;
      return r;
    });
    if (!row) throw notFound('Такого отклика нет');
    if ((row.status === 'interview' || row.status === 'rejected') && (row.before !== row.status || message)) {
      notify.status(id, row.status, message);
    }
    return { id: row.id, status: row.status };
  });

  app.get('/me/companies', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select c.id, c.name, c.field, c.city, c.people, c.founded, c.about, c.color, c.mark,
        case when c.logo_id is null then null else '/api/files/' || c.logo_id end as logo,
        (select count(*)::int from vacancies v where v.company_id = c.id and v.closed_at is null) as open
      from companies c where c.owner_id = ${user.id} order by open desc, c.name`;
    return { items };
  });

  app.put<{ Params: { id: string } }>('/me/companies/:id', writes, async (req) => {
    const user = await requireUser(sql, req);
    const c = parse(CompanyProfile, req.body);
    const [row] = await sql`
      update companies set field = ${c.field}, city = ${c.city}, people = ${c.people}, founded = ${c.founded}, about = ${c.about}
      where id = ${parse(Uuid, req.params.id)} and owner_id = ${user.id}
      returning id, field, city, people, founded, about`;
    if (!row) throw notFound('Среди ваших компаний такой нет');
    return row;
  });

  app.get('/me/templates', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql.begin(async (tx) => {
      const [fresh] = await tx`update users set templates_ready = true where id = ${user.id} and not templates_ready returning id`;
      if (fresh) {
        for (const [i, t] of DEFAULT_TEMPLATES.entries()) {
          await tx`
            insert into reply_templates (owner_id, kind, title, body, created_at)
            values (${user.id}, ${t.kind}, ${t.title}, ${t.body}, now() + ${i} * interval '1 millisecond')`;
        }
      }
      return tx`select id, kind, title, body from reply_templates where owner_id = ${user.id} order by created_at`;
    });
    return { items };
  });

  app.post('/me/templates', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const t = parse(Template, req.body);
    const [{ n } = { n: 0 }] = await sql<{ n: number }[]>`select count(*)::int as n from reply_templates where owner_id = ${user.id}`;
    if (n >= MAX_TEMPLATES) throw new ApiError(409, 'too_many', `Шаблонов может быть до ${MAX_TEMPLATES}. Удалите ненужный.`);
    // Пустой список готовых шаблонов больше не заполнится сам
    await sql`update users set templates_ready = true where id = ${user.id}`;
    const [row] = await sql`
      insert into reply_templates (owner_id, kind, title, body) values (${user.id}, ${t.kind}, ${t.title}, ${t.body})
      returning id, kind, title, body`;
    return reply.code(201).send(row);
  });

  app.put<{ Params: { id: string } }>('/me/templates/:id', writes, async (req) => {
    const user = await requireUser(sql, req);
    const t = parse(Template, req.body);
    const [row] = await sql`
      update reply_templates set kind = ${t.kind}, title = ${t.title}, body = ${t.body}
      where id = ${parse(Uuid, req.params.id)} and owner_id = ${user.id} returning id, kind, title, body`;
    if (!row) throw notFound('Такого шаблона нет');
    return row;
  });

  app.delete<{ Params: { id: string } }>('/me/templates/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    await sql`delete from reply_templates where id = ${parse(Uuid, req.params.id)} and owner_id = ${user.id}`;
    return reply.code(204).send();
  });
}
