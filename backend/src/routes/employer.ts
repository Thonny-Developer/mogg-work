import type { FastifyInstance } from 'fastify';

import { requireUser } from '../auth.ts';
import { companyLook } from '../companyLook.ts';
import type { Sql } from '../db.ts';
import { notFound, parse } from '../errors.ts';
import { NewVacancy, StatusChange, Uuid } from '../schemas.ts';
import { listColumns } from './vacancies.ts';

const writes = { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } };

export function employerRoutes(app: FastifyInstance, sql: Sql) {
  app.get('/me/vacancies', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select ${listColumns(sql)}, n.total as applications, n.fresh
      from vacancies v join companies c on c.id = v.company_id
      cross join lateral (
        select count(*)::int as total, (count(*) filter (where status = 'sent'))::int as fresh
        from applications a where a.vacancy_id = v.id
      ) n
      where c.owner_id = ${user.id} and v.closed_at is null
      order by n.fresh desc, v.posted_at desc limit 300`;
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
    return reply.code(201).send({ id: created!.id });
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
    const items = await sql`
      select id, status, resume, floor(extract(epoch from created_at) * 1000)::float8 as at
      from applications where vacancy_id = ${id} order by created_at desc limit 500`;
    return { vacancy, items };
  });

  app.patch<{ Params: { id: string } }>('/applications/:id', writes, async (req) => {
    const user = await requireUser(sql, req);
    const { status } = parse(StatusChange, req.body);
    // «Просмотрен» ставится только новым откликам и не отменяет принятое решение
    const [row] = await sql`
      update applications a
      set status = case when ${status} = 'viewed' and a.status <> 'sent' then a.status else ${status} end, updated_at = now()
      from vacancies v join companies c on c.id = v.company_id
      where a.id = ${parse(Uuid, req.params.id)} and v.id = a.vacancy_id and c.owner_id = ${user.id}
      returning a.id, a.status`;
    if (!row) throw notFound('Такого отклика нет');
    return row;
  });
}
