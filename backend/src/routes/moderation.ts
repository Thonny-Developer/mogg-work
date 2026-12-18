import type { FastifyInstance } from 'fastify';

import { isAdmin, requireAdmin, requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import { Report, Resolve, Uuid } from '../schemas.ts';

const writes = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

const BLOCKED_VACANCY = 'Снята модератором за нарушение правил';
const BANNED = 'Аккаунт работодателя заблокирован';

export function moderationRoutes(app: FastifyInstance, sql: Sql) {
  /** Жалоба. Резюме приходит по адресу ссылки, а хранится по владельцу: ссылка может смениться. */
  app.post('/reports', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const r = parse(Report, req.body);
    const [target] =
      r.kind === 'vacancy'
        ? await sql<{ id: string; owner: string }[]>`
            select v.id, c.owner_id as owner from vacancies v join companies c on c.id = v.company_id
            where v.id = ${r.target} and v.closed_at is null`
        : r.kind === 'resume'
          ? await sql<{ id: string; owner: string }[]>`
              select user_id as id, user_id as owner from resumes where share_id = ${r.target} and open`
          : await sql<{ id: string; owner: string }[]>`
              select id, author_id as owner from company_reviews where id = ${r.target} and hidden_at is null`;
    if (!target) throw notFound({ vacancy: 'Вакансия уже закрыта', resume: 'Резюме нет или его скрыли', review: 'Отзыв уже скрыт' }[r.kind]);
    if (target.owner === user.id) throw new ApiError(400, 'own', 'На своё жаловаться нельзя');
    const [created] = await sql`
      insert into reports (reporter_id, kind, target_id, reason, comment)
      values (${user.id}, ${r.kind}, ${target.id}, ${r.reason}, ${r.comment})
      on conflict (reporter_id, kind, target_id) do nothing returning id`;
    return reply.code(created ? 201 : 200).send({ ok: true });
  });

  /** Открытые жалобы, собранные по объекту: сначала то, на что жалуются чаще */
  app.get('/admin/reports', async (req) => {
    await requireAdmin(sql, req);
    const [items, [stats]] = await Promise.all([
      sql`
        select r.kind, r.target_id as target, count(*)::int as count,
          floor(extract(epoch from min(r.created_at)) * 1000)::float8 as at,
          array_agg(distinct r.reason) as reasons,
          coalesce(array_agg(r.comment order by r.created_at) filter (where r.comment <> ''), '{}') as comments,
          coalesce(v.title, rs.data->>'position', 'Отзыв о ' || rc.name, '') as title,
          coalesce(c.name, rs.data->>'name', left(concat_ws(' · ', nullif(cr.pros, ''), nullif(cr.cons, '')), 300), '') as subtitle,
          case r.kind when 'vacancy' then '/vacancies/' || v.id when 'resume' then '/cv/' || rs.share_id
            else '/companies/' || cr.company_id || '#reviews' end as link,
          coalesce(c.owner_id, rs.user_id, cr.author_id) as owner,
          o.email as "ownerEmail"
        from reports r
        left join vacancies v on r.kind = 'vacancy' and v.id = r.target_id
        left join companies c on c.id = v.company_id
        left join resumes rs on r.kind = 'resume' and rs.user_id = r.target_id
        left join company_reviews cr on r.kind = 'review' and cr.id = r.target_id
        left join companies rc on rc.id = cr.company_id
        left join users o on o.id = coalesce(c.owner_id, rs.user_id, cr.author_id)
        where r.resolved_at is null
        group by r.kind, r.target_id, v.id, c.id, rs.user_id, cr.id, rc.name, o.email
        order by count(*) desc, min(r.created_at)
        limit 200`,
      sql`
        select (select count(*)::int from users where banned_at is null) as users,
          (select count(*)::int from vacancies where closed_at is null) as vacancies,
          (select count(*)::int from applications) as applications,
          (select count(*)::int from reports where resolved_at is null) as reports`,
    ]);
    return { items: items.map((i) => ({ ...i, ownerAdmin: i.ownerEmail ? isAdmin(i.ownerEmail) : false })), stats };
  });

  /** Решение по объекту закрывает все жалобы на него */
  app.post('/admin/reports/resolve', writes, async (req) => {
    await requireAdmin(sql, req);
    const { kind, target, action } = parse(Resolve, req.body);
    await sql.begin(async (tx) => {
      if (action === 'hide') {
        if (kind === 'vacancy') {
          await tx`update vacancies set closed_at = coalesce(closed_at, now()), blocked_reason = ${BLOCKED_VACANCY} where id = ${target}`;
        } else if (kind === 'resume') {
          await tx`update resumes set open = false, blocked_at = now() where user_id = ${target}`;
        } else {
          await tx`update company_reviews set hidden_at = now() where id = ${target}`;
        }
      }
      await tx`
        update reports set resolved_at = now(), resolution = ${action === 'hide' ? 'hidden' : 'dismissed'}
        where kind = ${kind} and target_id = ${target} and resolved_at is null`;
    });
    return { ok: true };
  });

  /** Блокировка: выход со всех устройств, вакансии закрыты, резюме скрыто, жалобы на него решены */
  app.post<{ Params: { id: string } }>('/admin/users/:id/ban', writes, async (req) => {
    const admin = await requireAdmin(sql, req);
    const id = parse(Uuid, req.params.id);
    if (id === admin.id) throw new ApiError(400, 'self', 'Себя заблокировать нельзя');
    await sql.begin(async (tx) => {
      const [user] = await tx<{ email: string }[]>`update users set banned_at = coalesce(banned_at, now()) where id = ${id} returning email`;
      if (!user) throw notFound('Такого пользователя нет');
      if (isAdmin(user.email)) throw new ApiError(400, 'admin', 'Модератора заблокировать нельзя');
      await tx`delete from sessions where user_id = ${id}`;
      await tx`
        update vacancies v set closed_at = now(), blocked_reason = ${BANNED} from companies c
        where c.id = v.company_id and c.owner_id = ${id} and v.closed_at is null`;
      await tx`update resumes set open = false, blocked_at = now() where user_id = ${id}`;
      await tx`update company_reviews set hidden_at = coalesce(hidden_at, now()) where author_id = ${id}`;
      await tx`
        update reports r set resolved_at = now(), resolution = 'hidden'
        where r.resolved_at is null and (
          (r.kind = 'resume' and r.target_id = ${id}) or
          (r.kind = 'review' and r.target_id in (select cr.id from company_reviews cr where cr.author_id = ${id})) or
          (r.kind = 'vacancy' and r.target_id in (select v.id from vacancies v join companies c on c.id = v.company_id where c.owner_id = ${id})))`;
    });
    return { ok: true };
  });
}
