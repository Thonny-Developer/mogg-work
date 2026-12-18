import type { FastifyInstance } from 'fastify';

import { findUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { notFound, parse } from '../errors.ts';
import { SalaryQuery, Uuid, VacancyQuery } from '../schemas.ts';

/** Гистограмма зарплат: 12 ступеней по 200 тыс., первая начинается с 200 */
const STEPS = 12;

export const companyJson = (sql: Sql) =>
  sql`json_build_object('id', c.id, 'name', c.name, 'field', c.field, 'city', c.city, 'color', c.color, 'mark', c.mark,
    'logo', case when c.logo_id is null then null else '/api/files/' || c.logo_id end)`;

/** Поля для списка. Описание и задачи отдаёт только страница вакансии. */
export const listColumns = (sql: Sql) => sql`
  v.id, v.title, v.salary_from as "from", v.salary_to as "to", v.city, v.format, v.level, v.stack,
  floor(extract(epoch from v.posted_at) * 1000)::float8 as "postedAt", v.closed_at is not null as closed,
  ${companyJson(sql)} as company`;

export function vacancyRoutes(app: FastifyInstance, sql: Sql) {
  app.get('/vacancies', async (req) => {
    const f = parse(VacancyQuery, req.query);
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);

    const base = sql`
      v.closed_at is null
      ${f.remote ? sql`and v.format = 'remote'` : sql``}
      ${f.company ? sql`and v.company_id = ${f.company}` : sql``}
      ${f.stack.length ? sql`and v.stack && ${f.stack}::text[]` : sql``}
      ${words.reduce((rest, w) => sql`${rest} and v.search like ${`%${w.replace(/[\\%_]/g, '\\$&')}%`}`, sql``)}`;

    const [items, buckets] = await Promise.all([
      sql`
        select ${listColumns(sql)}
        from vacancies v join companies c on c.id = v.company_id
        where ${base} and v.salary_to >= ${f.min}
        order by
          ${f.stack.length ? sql`cardinality(array(select unnest(v.stack) intersect select unnest(${f.stack}::text[]))) desc,` : sql``}
          v.posted_at desc, v.id
        limit ${f.limit} offset ${f.offset}`,
      sql<{ bucket: number; count: number; fit: number }[]>`
        select least(${STEPS - 1}::int, greatest(0, (v.salary_to - 200) / 200)) as bucket,
               count(*)::int as count, (count(*) filter (where v.salary_to >= ${f.min}))::int as fit
        from vacancies v where ${base} group by 1`,
    ]);

    const histogram = new Array<number>(STEPS).fill(0);
    let total = 0;
    for (const b of buckets) {
      histogram[b.bucket] = b.count;
      total += b.fit;
    }
    return { items, total, histogram };
  });

  app.get('/stacks', async () => ({
    items: await sql`
      select s.name, count(*)::int as count, max(v.salary_to) as top
      from vacancies v cross join lateral unnest(v.stack) as s(name)
      where v.closed_at is null group by s.name order by count desc, s.name`,
  }));

  app.get<{ Params: { id: string } }>('/vacancies/:id', async (req) => {
    const id = parse(Uuid, req.params.id);
    const user = await findUser(sql, req);
    const [vacancy] = await sql`
      select ${listColumns(sql)}, v.about, v.tasks, v.needs, v.blocked_reason as blocked,
        c.owner_id is not distinct from ${user?.id ?? null}::uuid as mine,
        (select json_build_object('id', a.id, 'status', a.status, 'at', floor(extract(epoch from a.created_at) * 1000)::float8)
         from applications a where a.vacancy_id = v.id and a.user_id = ${user?.id ?? null}::uuid) as application,
        exists (select 1 from favorites f where f.vacancy_id = v.id and f.user_id = ${user?.id ?? null}::uuid) as saved
      from vacancies v join companies c on c.id = v.company_id where v.id = ${id}`;
    if (!vacancy) throw notFound('Такой вакансии нет');
    // Свои просмотры работодатель в статистике не видит. День считаем по Алматы.
    if (!vacancy.mine && !vacancy.closed) {
      await sql`
        insert into vacancy_views (vacancy_id, day) values (${id}, (now() at time zone 'Asia/Almaty')::date)
        on conflict (vacancy_id, day) do update set n = vacancy_views.n + 1`;
    }
    return vacancy;
  });

  /** Похожие: общий стек важнее всего, затем уровень и пересечение зарплатных вилок */
  app.get<{ Params: { id: string } }>('/vacancies/:id/similar', async (req) => {
    const id = parse(Uuid, req.params.id);
    const items = await sql`
      select ${listColumns(sql)}
      from vacancies base
      join vacancies v on v.id <> base.id and v.closed_at is null and v.stack && base.stack
      join companies c on c.id = v.company_id
      where base.id = ${id}
      order by
        cardinality(array(select unnest(v.stack) intersect select unnest(base.stack))) * 3
          + (v.level = base.level)::int * 2
          + (v.salary_from <= base.salary_to and v.salary_to >= base.salary_from)::int
          + (v.city = base.city or v.format = 'remote')::int desc,
        v.posted_at desc
      limit 4`;
    return { items };
  });

  /**
   * Зарплаты по уровню: вилки вакансий за год, кроме снятых модератором.
   * Нижняя граница — четверть вакансий платит меньше, верхняя — четверть платит больше. Всё в тысячах тенге.
   */
  app.get('/salaries', async (req) => {
    const { stack } = parse(SalaryQuery, req.query);
    const fresh = sql`v.posted_at > now() - interval '365 days' and v.blocked_reason is null`;
    const [levels, stacks] = await Promise.all([
      sql`
        select v.level, count(*)::int as n,
          round(percentile_cont(0.25) within group (order by v.salary_from))::int as low,
          round(percentile_cont(0.5) within group (order by (v.salary_from + v.salary_to) / 2.0))::int as mid,
          round(percentile_cont(0.75) within group (order by v.salary_to))::int as high
        from vacancies v
        where ${fresh} ${stack ? sql`and ${stack} = any(v.stack)` : sql``}
        group by v.level`,
      sql`
        select s.name, v.level, count(*)::int as n,
          round(percentile_cont(0.5) within group (order by (v.salary_from + v.salary_to) / 2.0))::int as mid
        from vacancies v cross join lateral unnest(v.stack) as s(name)
        where ${fresh}
        group by s.name, v.level`,
    ]);
    return { levels, stacks };
  });

  /** Для карты сайта: только открытые вакансии и компании, у которых они есть */
  app.get('/sitemap', async () => {
    const [vacancies, companies] = await Promise.all([
      sql`select id, floor(extract(epoch from posted_at) * 1000)::float8 as at from vacancies where closed_at is null order by posted_at desc limit 40000`,
      sql`select distinct company_id as id from vacancies where closed_at is null limit 10000`,
    ]);
    return { vacancies, companies };
  });

  app.get<{ Params: { id: string } }>('/companies/:id', async (req) => {
    const id = parse(Uuid, req.params.id);
    const [company] = await sql`
      select id, name, field, city, people, founded, about, color, mark,
        case when logo_id is null then null else '/api/files/' || logo_id end as logo
      from companies where id = ${id}`;
    if (!company) throw notFound('Такой компании нет');
    return company;
  });
}
