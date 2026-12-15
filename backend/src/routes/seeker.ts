import type { FastifyInstance } from 'fastify';

import { requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import { Resume, Uuid } from '../schemas.ts';
import { listColumns } from './vacancies.ts';

const writes = { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } };

export function seekerRoutes(app: FastifyInstance, sql: Sql) {
  app.get('/me/resume', async (req) => {
    const user = await requireUser(sql, req);
    const [row] = await sql<{ data: Resume }[]>`select data from resumes where user_id = ${user.id}`;
    return { resume: row?.data ?? null };
  });

  app.put('/me/resume', writes, async (req) => {
    const user = await requireUser(sql, req);
    const resume = parse(Resume, req.body);
    await sql`
      insert into resumes (user_id, data) values (${user.id}, ${sql.json(resume)})
      on conflict (user_id) do update set data = excluded.data, updated_at = now()`;
    return { resume };
  });

  app.get('/me/applications', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select a.id, a.status, floor(extract(epoch from a.created_at) * 1000)::float8 as at, row_to_json(x) as vacancy
      from applications a
      cross join lateral (
        select ${listColumns(sql)} from vacancies v join companies c on c.id = v.company_id where v.id = a.vacancy_id
      ) x
      where a.user_id = ${user.id} order by a.created_at desc limit 500`;
    return { items };
  });

  app.post<{ Params: { id: string } }>('/vacancies/:id/apply', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const [vacancy] = await sql<{ closed: boolean; mine: boolean }[]>`
      select v.closed_at is not null as closed, c.owner_id = ${user.id} as mine
      from vacancies v join companies c on c.id = v.company_id where v.id = ${id}`;
    if (!vacancy) throw notFound('Такой вакансии нет');
    if (vacancy.closed) throw new ApiError(409, 'closed', 'Работодатель снял вакансию с публикации');
    if (vacancy.mine) throw new ApiError(409, 'own', 'Это ваша вакансия');

    const [row] = await sql<{ data: Resume }[]>`select data from resumes where user_id = ${user.id}`;
    const r = row?.data;
    if (!r?.name || !r.position || !r.contact) {
      throw new ApiError(422, 'resume_incomplete', 'Добавьте в резюме имя, должность и контакт');
    }
    // Повторное нажатие возвращает уже созданный отклик
    const [application] = await sql`
      insert into applications (vacancy_id, user_id, resume) values (${id}, ${user.id}, ${sql.json(r)})
      on conflict (vacancy_id, user_id) do update set vacancy_id = excluded.vacancy_id
      returning id, status, floor(extract(epoch from created_at) * 1000)::float8 as at`;
    return reply.code(201).send(application);
  });

  app.delete<{ Params: { id: string } }>('/me/applications/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const [gone] = await sql`
      delete from applications where id = ${parse(Uuid, req.params.id)} and user_id = ${user.id} and status <> 'rejected' returning id`;
    if (!gone) throw notFound('Этот отклик нельзя отозвать');
    return reply.code(204).send();
  });
}
