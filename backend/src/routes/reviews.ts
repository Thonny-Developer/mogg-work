import type { FastifyInstance } from 'fastify';

import { findUser, requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import { Review, ReviewReply, Uuid } from '../schemas.ts';

const writes = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

/**
 * Отзывы о компании. Оставить может только тот, кого компания звала на интервью:
 * так отзыв пишут люди, которые правда с ней общались. Автор не показывается никому, даже компании.
 */
export function reviewRoutes(app: FastifyInstance, sql: Sql) {
  const eligible = (company: string, user: string) => sql`
    exists (select 1 from applications a join vacancies v on v.id = a.vacancy_id
            where v.company_id = ${company} and a.user_id = ${user} and a.interviewed_at is not null)`;

  app.get<{ Params: { id: string } }>('/companies/:id/reviews', async (req) => {
    const id = parse(Uuid, req.params.id);
    const user = await findUser(sql, req);
    const [company] = await sql<{ owner: string }[]>`select owner_id as owner from companies where id = ${id}`;
    if (!company) throw notFound('Такой компании нет');
    const [items, [summary], [me]] = await Promise.all([
      sql`
        select r.id, r.rating, r.pros, r.cons, r.reply,
          floor(extract(epoch from r.created_at) * 1000)::float8 as at,
          r.author_id = ${user?.id ?? null}::uuid as mine
        from company_reviews r where r.company_id = ${id} and r.hidden_at is null
        order by r.created_at desc limit 200`,
      sql<{ count: number; rating: number | null }[]>`
        select count(*)::int as count, round(avg(rating), 1)::float8 as rating
        from company_reviews where company_id = ${id} and hidden_at is null`,
      user
        ? sql<{ can: boolean }[]>`select ${eligible(id, user.id)} as can`
        : Promise.resolve([{ can: false }]),
    ]);
    return { items, ...summary, canReview: !!me?.can && company.owner !== user?.id, owner: company.owner === user?.id };
  });

  /** Повторная отправка правит свой отзыв. Скрытый модератором вернуть нельзя. */
  app.put<{ Params: { id: string } }>('/companies/:id/reviews', writes, async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const r = parse(Review, req.body);
    const [check] = await sql<{ can: boolean }[]>`select ${eligible(id, user.id)} as can`;
    if (!check?.can) throw new ApiError(403, 'not_eligible', 'Отзыв могут оставить те, кого компания звала на интервью');
    const [saved] = await sql`
      insert into company_reviews (company_id, author_id, rating, pros, cons)
      values (${id}, ${user.id}, ${r.rating}, ${r.pros}, ${r.cons})
      on conflict (company_id, author_id) do update
        set rating = excluded.rating, pros = excluded.pros, cons = excluded.cons, updated_at = now()
        where company_reviews.hidden_at is null
      returning id`;
    if (!saved) throw new ApiError(403, 'blocked', 'Модератор скрыл ваш отзыв');
    return { id: saved.id };
  });

  app.delete<{ Params: { id: string } }>('/companies/:id/reviews', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    await sql`delete from company_reviews where company_id = ${id} and author_id = ${user.id} and hidden_at is null`;
    return reply.code(204).send();
  });

  /** Ответ компании под отзывом. Пустой текст убирает ответ. */
  app.put<{ Params: { id: string } }>('/reviews/:id/reply', writes, async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const { body } = parse(ReviewReply, req.body);
    const [row] = await sql`
      update company_reviews r set reply = ${body} from companies c
      where r.id = ${id} and c.id = r.company_id and c.owner_id = ${user.id} and r.hidden_at is null
      returning r.id`;
    if (!row) throw notFound('Такого отзыва нет');
    return { reply: body };
  });
}
