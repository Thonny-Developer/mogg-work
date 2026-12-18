import type { FastifyInstance } from 'fastify';

import { requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import { Apply, Resume, SavedSearch, Uuid, Visibility } from '../schemas.ts';
import type { Notifier } from '../notify.ts';
import { publicTelegram } from '../telegram.ts';
import { verifiedSql } from './quizzes.ts';
import { listColumns } from './vacancies.ts';

const writes = { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } };
const MAX_SEARCHES = 20;
const KEEP = ['languages', 'certificates'] as const;

export function seekerRoutes(app: FastifyInstance, sql: Sql, notify: Notifier) {
  app.get('/me/resume', async (req) => {
    const user = await requireUser(sql, req);
    const [[row], [v]] = await Promise.all([
      sql<{ data: Resume; open: boolean; share_id: string }[]>`select data, open, share_id from resumes where user_id = ${user.id}`,
      sql<{ verified: unknown[]; telegram: string | null }[]>`
        select ${verifiedSql(sql, 'u.id')} as verified, ${publicTelegram(sql, 'u')} as telegram from users u where u.id = ${user.id}`,
    ]);
    return { resume: row?.data ?? null, open: row?.open ?? false, shareId: row?.share_id ?? null, verified: v?.verified ?? [], telegram: v?.telegram ?? null };
  });

  /** Открытое резюме видно в каталоге работодателей и по ссылке */
  app.put('/me/resume/visibility', writes, async (req) => {
    const user = await requireUser(sql, req);
    const { open } = parse(Visibility, req.body);
    const [row] = await sql<{ data: Resume; blocked: boolean }[]>`
      select data, blocked_at is not null as blocked from resumes where user_id = ${user.id}`;
    if (open && row?.blocked) throw new ApiError(403, 'blocked', 'Модератор скрыл резюме за нарушение правил');
    if (open && (!row?.data.name || !row.data.position)) {
      throw new ApiError(422, 'resume_incomplete', 'Чтобы открыть резюме, укажите имя и должность');
    }
    if (!row) return { open: false, shareId: null };
    const [saved] = await sql`update resumes set open = ${open} where user_id = ${user.id} returning open, share_id as "shareId"`;
    return saved;
  });

  app.put('/me/resume', writes, async (req) => {
    const user = await requireUser(sql, req);
    const resume = parse(Resume, req.body);
    // Поля, которых клиент не прислал, берём из сохранённого резюме
    const [old] = await sql<{ data: Resume }[]>`select data from resumes where user_id = ${user.id}`;
    for (const key of KEEP) if (resume[key] === undefined && old?.data[key]) Object.assign(resume, { [key]: old.data[key] });
    // Прикрепить можно только свой файл
    const files = [...new Set((resume.certificates ?? []).map((c) => c.file).filter((f): f is string => !!f))];
    if (files.length) {
      const [{ n } = { n: 0 }] = await sql<{ n: number }[]>`
        select count(*)::int as n from files where id = any(${files}::uuid[]) and owner_id = ${user.id} and kind = 'certificate'`;
      if (n !== files.length) throw new ApiError(400, 'invalid', 'Файл сертификата не найден. Загрузите его ещё раз.', { certificates: 'Файл не найден' });
    }
    const [row] = await sql<{ open: boolean; share_id: string }[]>`
      insert into resumes (user_id, data) values (${user.id}, ${sql.json(resume)})
      on conflict (user_id) do update set data = excluded.data, updated_at = now()
      returning open, share_id`;
    // Открытое резюме без имени или должности в каталоге не нужно
    if (row!.open && (!resume.name || !resume.position)) await sql`update resumes set open = false where user_id = ${user.id}`;
    return { resume, open: row!.open && !!(resume.name && resume.position), shareId: row!.share_id };
  });

  app.get('/me/applications', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select a.id, a.status, a.invited, floor(extract(epoch from a.created_at) * 1000)::float8 as at, row_to_json(x) as vacancy,
        (select count(*)::int from messages m where m.application_id = a.id and m.author_id <> a.user_id and m.created_at > a.seeker_seen_at) as unread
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
    const { letter } = parse(Apply, req.body ?? undefined);
    // Повторное нажатие возвращает уже созданный отклик. Письмо уходит только с первым.
    const application = await sql.begin(async (tx) => {
      const [a] = await tx<{ id: string; status: string; at: number; created: boolean }[]>`
        insert into applications (vacancy_id, user_id, resume, letter, employer_seen_at) values (${id}, ${user.id}, ${tx.json(r)}, ${letter}, '-infinity')
        on conflict (vacancy_id, user_id) do update set vacancy_id = excluded.vacancy_id
        returning id, status, floor(extract(epoch from created_at) * 1000)::float8 as at, xmax = 0 as created`;
      const [m] = a!.created && letter
        ? await tx<{ id: string }[]>`insert into messages (application_id, author_id, body) values (${a!.id}, ${user.id}, ${letter}) returning id`
        : [];
      return { ...a!, message: m?.id };
    });
    if (application.message) notify.message(application.message);
    const { created, message: _, ...rest } = application;
    return reply.code(created ? 201 : 200).send(rest);
  });

  app.delete<{ Params: { id: string } }>('/me/applications/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const [gone] = await sql`
      delete from applications where id = ${parse(Uuid, req.params.id)} and user_id = ${user.id} and status <> 'rejected' returning id`;
    if (!gone) throw notFound('Этот отклик нельзя отозвать');
    return reply.code(204).send();
  });

  app.get('/me/favorites', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select ${listColumns(sql)} from favorites f
      join vacancies v on v.id = f.vacancy_id join companies c on c.id = v.company_id
      where f.user_id = ${user.id} order by v.closed_at is not null, f.created_at desc limit 500`;
    return { items };
  });

  app.put<{ Params: { id: string } }>('/me/favorites/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const [row] = await sql`
      insert into favorites (user_id, vacancy_id) select ${user.id}, id from vacancies where id = ${parse(Uuid, req.params.id)}
      on conflict do nothing returning vacancy_id`;
    if (!row && !(await sql`select 1 from vacancies where id = ${req.params.id}`).length) throw notFound('Такой вакансии нет');
    return reply.code(204).send();
  });

  app.delete<{ Params: { id: string } }>('/me/favorites/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    await sql`delete from favorites where user_id = ${user.id} and vacancy_id = ${parse(Uuid, req.params.id)}`;
    return reply.code(204).send();
  });

  app.get('/me/searches', async (req) => {
    const user = await requireUser(sql, req);
    const items = await sql`
      select s.id, s.q, s.stack, s.min, s.remote, floor(extract(epoch from s.created_at) * 1000)::float8 as at,
        (select count(*)::int from vacancies v
         where v.closed_at is null and v.posted_at > s.created_at
           and (cardinality(s.stack) = 0 or v.stack && s.stack) and v.salary_to >= s.min
           and (not s.remote or v.format = 'remote')
           and not exists (select 1 from unnest(s.words) w where position(w in v.search) = 0)) as fresh
      from saved_searches s where s.user_id = ${user.id} order by s.created_at desc`;
    return { items };
  });

  app.post('/me/searches', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const f = parse(SavedSearch, req.body);
    if (!f.q && !f.stack.length && !f.min && !f.remote) {
      throw new ApiError(422, 'empty_search', 'Выберите хотя бы один фильтр, тогда поиск можно сохранить');
    }
    const [{ count } = { count: 0 }] = await sql<{ count: number }[]>`select count(*)::int as count from saved_searches where user_id = ${user.id}`;
    if (count >= MAX_SEARCHES) throw new ApiError(409, 'too_many', `Сохранить можно до ${MAX_SEARCHES} поисков. Удалите ненужный.`);
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    const stack = [...f.stack].sort();
    const [row] = await sql`
      insert into saved_searches (user_id, q, words, stack, min, remote) values (${user.id}, ${f.q}, ${words}, ${stack}, ${f.min}, ${f.remote})
      on conflict (user_id, q, stack, min, remote) do update set q = excluded.q
      returning id`;
    return reply.code(201).send(row);
  });

  app.delete<{ Params: { id: string } }>('/me/searches/:id', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    await sql`delete from saved_searches where id = ${parse(Uuid, req.params.id)} and user_id = ${user.id}`;
    return reply.code(204).send();
  });
}
