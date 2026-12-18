import type { FastifyInstance } from 'fastify';

import { avatarUrl, findUser, requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import type { Notifier } from '../notify.ts';
import { publicTelegram } from '../telegram.ts';
import { verifiedSql } from './quizzes.ts';
import { CandidateQuery, Invite, type Resume, Uuid } from '../schemas.ts';

const writes = { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } };

export function candidateRoutes(app: FastifyInstance, sql: Sql, notify: Notifier) {
  /** Каталог открытых резюме. Контакты в списке не отдаются, они есть на странице резюме. */
  app.get('/candidates', async (req) => {
    const user = await requireUser(sql, req);
    const f = parse(CandidateQuery, req.query);
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    const items = await sql`
      select r.share_id as id, ${avatarUrl(sql, 'u')} as avatar, r.data->>'name' as name, r.data->>'position' as position, r.data->>'city' as city,
        r.data->>'salary' as salary, r.data->'skills' as skills, coalesce(r.data->'languages', '[]') as languages, floor(extract(epoch from r.updated_at) * 1000)::float8 as at
      from resumes r join users u on u.id = r.user_id
      where r.open and r.user_id <> ${user.id}
        ${f.stack.length ? sql`and r.data->'skills' ?| ${f.stack}::text[]` : sql``}
        ${f.lang ? sql`and exists (select 1 from jsonb_array_elements(coalesce(r.data->'languages', '[]')) l where lower(l->>'name') = ${f.lang.toLowerCase()})` : sql``}
        ${words.reduce(
          (rest, w) => sql`${rest} and lower(concat_ws(' ', r.data->>'name', r.data->>'position', r.data->>'city', r.data->>'about')) like ${`%${w.replace(/[\\%_]/g, '\\$&')}%`}`,
          sql``,
        )}
      order by
        ${f.stack.length ? sql`(select count(*) from jsonb_array_elements_text(r.data->'skills') s where s = any(${f.stack}::text[])) desc,` : sql``}
        r.updated_at desc
      limit ${f.limit}`;
    return { items };
  });

  /** Резюме по ссылке. Закрытое видит только владелец. Работодателю приходят его вакансии, чтобы позвать. */
  app.get<{ Params: { id: string } }>('/cv/:id', async (req) => {
    const id = parse(Uuid, req.params.id);
    const user = await findUser(sql, req);
    const [row] = await sql<{ data: Resume; open: boolean; mine: boolean; at: number; user_id: string; avatar: string | null }[]>`
      select r.data, r.open, r.user_id = ${user?.id ?? null}::uuid as mine, r.user_id, ${avatarUrl(sql, 'u')} as avatar,
        ${verifiedSql(sql, 'r.user_id')} as verified, ${publicTelegram(sql, 'u')} as telegram,
        floor(extract(epoch from r.updated_at) * 1000)::float8 as at
      from resumes r join users u on u.id = r.user_id where r.share_id = ${id}`;
    if (!row || (!row.open && !row.mine)) throw notFound('Резюме нет или его скрыли');
    const vacancies = user && !row.mine
      ? await sql`
          select v.id, v.title, c.name as company, a.id as application
          from vacancies v join companies c on c.id = v.company_id
          left join applications a on a.vacancy_id = v.id and a.user_id = ${row.user_id}
          where c.owner_id = ${user.id} and v.closed_at is null order by v.posted_at desc limit 300`
      : [];
    return { id, resume: row.data, avatar: row.avatar, open: row.open, mine: row.mine, at: row.at, vacancies };
  });

  /** Работодатель зовёт кандидата первым: появляется отклик со статусом «Интервью» и переписка */
  app.post<{ Params: { id: string } }>('/cv/:id/invite', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const { vacancy, message } = parse(Invite, req.body);
    const [cv] = await sql<{ user_id: string; data: Resume }[]>`select user_id, data from resumes where share_id = ${id} and open`;
    if (!cv) throw notFound('Резюме нет или его скрыли');
    if (cv.user_id === user.id) throw new ApiError(409, 'own', 'Это ваше резюме');
    const [v] = await sql`
      select v.id from vacancies v join companies c on c.id = v.company_id
      where v.id = ${vacancy} and c.owner_id = ${user.id} and v.closed_at is null`;
    if (!v) throw notFound('Среди ваших открытых вакансий такой нет');

    const created = await sql.begin(async (tx) => {
      const [a] = await tx<{ id: string }[]>`
        insert into applications (vacancy_id, user_id, resume, status, invited, seeker_seen_at)
        values (${vacancy}, ${cv.user_id}, ${tx.json(cv.data)}, 'interview', true, '-infinity')
        on conflict (vacancy_id, user_id) do nothing returning id`;
      if (a && message) await tx`insert into messages (application_id, author_id, body) values (${a.id}, ${user.id}, ${message})`;
      return a;
    });
    if (!created) {
      const [old] = await sql`select id from applications where vacancy_id = ${vacancy} and user_id = ${cv.user_id}`;
      throw new ApiError(409, 'already', 'Этот кандидат уже откликался на вакансию', { application: String(old?.id ?? '') });
    }
    notify.status(created.id, 'interview', message, true);
    return reply.code(201).send({ id: created.id });
  });
}
