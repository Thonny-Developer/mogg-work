import type { FastifyInstance } from 'fastify';

import { avatarUrl, requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { notFound, parse } from '../errors.ts';
import type { Notifier } from '../notify.ts';
import { NewMessage, Uuid } from '../schemas.ts';
import { listColumns } from './vacancies.ts';

const writes = { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } };

type Access = { id: string; seeker: boolean; employer: boolean; status: string };

/** Переписку видят только соискатель и владелец вакансии */
async function access(sql: Sql, applicationId: string, userId: string): Promise<Access> {
  const [row] = await sql<Access[]>`
    select a.id, a.user_id = ${userId} as seeker, c.owner_id = ${userId} as employer, a.status
    from applications a join vacancies v on v.id = a.vacancy_id join companies c on c.id = v.company_id
    where a.id = ${applicationId}`;
  if (!row || !(row.seeker || row.employer)) throw notFound('Такой переписки нет');
  return row;
}

export function threadRoutes(app: FastifyInstance, sql: Sql, notify: Notifier) {
  /** Отклик целиком: вакансия, резюме, статус и сообщения. Открытие отмечает сообщения прочитанными. */
  app.get<{ Params: { id: string } }>('/applications/:id/thread', async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const who = await access(sql, id, user.id);
    // Работодатель открыл переписку, значит увидел и резюме
    const [a] = await sql`
      update applications set
        ${who.employer ? sql`employer_seen_at = now(), status = case when status = 'sent' then 'viewed' else status end` : sql`seeker_seen_at = now()`}
      where id = ${id}
      returning id, status, invited, resume, user_id, floor(extract(epoch from created_at) * 1000)::float8 as at`;
    const [[vacancy], messages, [seeker]] = await Promise.all([
      sql`
        select ${listColumns(sql)} from applications a
        join vacancies v on v.id = a.vacancy_id join companies c on c.id = v.company_id where a.id = ${id}`,
      sql`
        select id, body, author_id = ${user.id} as mine, floor(extract(epoch from created_at) * 1000)::float8 as at
        from messages where application_id = ${id} order by created_at, id limit 2000`,
      sql<{ avatar: string | null }[]>`select ${avatarUrl(sql, 'users')} as avatar from users where id = ${a!.user_id}`,
    ]);
    const { user_id: _, ...rest } = a!;
    return { ...rest, avatar: seeker?.avatar ?? null, role: who.employer ? 'employer' : 'seeker', vacancy, messages };
  });

  app.post<{ Params: { id: string } }>('/applications/:id/messages', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const { body } = parse(NewMessage, req.body);
    const who = await access(sql, id, user.id);
    const [message] = await sql.begin(async (tx) => {
      await tx`update applications set ${who.employer ? tx`employer_seen_at` : tx`seeker_seen_at`} = now() where id = ${id}`;
      return tx<{ id: string }[]>`
        insert into messages (application_id, author_id, body) values (${id}, ${user.id}, ${body})
        returning id, body, true as mine, floor(extract(epoch from created_at) * 1000)::float8 as at`;
    });
    notify.message(message!.id);
    return reply.code(201).send(message);
  });
}
