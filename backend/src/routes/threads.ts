import type { FastifyInstance } from 'fastify';

import { avatarUrl, requireUser } from '../auth.ts';
import { publicTelegram } from '../telegram.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import { almaty, interviewIcs } from '../ics.ts';
import { config } from '../config.ts';
import type { Notifier } from '../notify.ts';
import { NewMessage, Slots, Uuid } from '../schemas.ts';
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
  const slotList = (id: string) => sql`
    select id, floor(extract(epoch from starts_at) * 1000)::float8 as "startsAt", minutes, place, chosen
    from interview_slots where application_id = ${id} order by starts_at`;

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
    const [[vacancy], messages, [seeker], slots] = await Promise.all([
      sql`
        select ${listColumns(sql)} from applications a
        join vacancies v on v.id = a.vacancy_id join companies c on c.id = v.company_id where a.id = ${id}`,
      sql`
        select id, body, author_id = ${user.id} as mine, floor(extract(epoch from created_at) * 1000)::float8 as at
        from messages where application_id = ${id} order by created_at, id limit 2000`,
      // Telegram собеседника: работодатель видит кандидата, кандидат — работодателя
      sql<{ avatar: string | null; telegram: string | null }[]>`
        select ${avatarUrl(sql, 'u')} as avatar, ${publicTelegram(sql, who.employer ? 'u' : 'o')} as telegram
        from applications ap join users u on u.id = ap.user_id
        join vacancies v on v.id = ap.vacancy_id join companies c on c.id = v.company_id join users o on o.id = c.owner_id
        where ap.id = ${id}`,
      slotList(id),
    ]);
    const { user_id: _, ...rest } = a!;
    return { ...rest, avatar: seeker?.avatar ?? null, telegram: seeker?.telegram ?? null, role: who.employer ? 'employer' : 'seeker', vacancy, messages, slots };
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

  /** Работодатель предлагает варианты времени. Новые варианты заменяют прежние, в том числе уже выбранный. */
  app.post<{ Params: { id: string } }>('/applications/:id/slots', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const f = parse(Slots, req.body);
    const who = await access(sql, id, user.id);
    if (!who.employer) throw notFound('Такой переписки нет');
    const times = [...new Set(f.slots.map((x) => new Date(x.startsAt).getTime()))].sort((a, b) => a - b);
    const now = Date.now();
    if (times.some((t) => t < now + 15 * 60_000 || t > now + 90 * 86_400_000)) {
      throw new ApiError(400, 'invalid', 'Время должно быть в будущем, не раньше чем через 15 минут и не позже чем через 90 дней', { slots: 'Проверьте время' });
    }
    await sql.begin(async (tx) => {
      await tx`delete from interview_slots where application_id = ${id}`;
      for (const t of times) {
        await tx`insert into interview_slots (application_id, starts_at, minutes, place) values (${id}, ${new Date(t)}, ${f.minutes}, ${f.place})`;
      }
      const lines = times.map((t) => `• ${almaty(new Date(t))}`).join('\n');
      await tx`
        insert into messages (application_id, author_id, body)
        values (${id}, ${user.id}, ${`Предлагаю время интервью (по Алматы, ${f.minutes} мин):\n${lines}${f.place ? `\nГде: ${f.place}` : ''}`})`;
      await tx`update applications set status = 'interview', updated_at = now(), employer_seen_at = now() where id = ${id}`;
    });
    notify.slotsProposed(id);
    return reply.code(201).send({ slots: await slotList(id) });
  });

  app.post<{ Params: { id: string; slot: string } }>('/applications/:id/slots/:slot/choose', writes, async (req) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const slot = parse(Uuid, req.params.slot);
    const who = await access(sql, id, user.id);
    if (!who.seeker) throw notFound('Такой переписки нет');
    const chosen = await sql.begin(async (tx) => {
      const [s] = await tx<{ starts_at: Date }[]>`
        select starts_at from interview_slots where id = ${slot} and application_id = ${id} and starts_at > now() for update`;
      if (!s) return null;
      await tx`update interview_slots set chosen = (id = ${slot}) where application_id = ${id}`;
      await tx`insert into messages (application_id, author_id, body) values (${id}, ${user.id}, ${`Выбираю время: ${almaty(s.starts_at)}`})`;
      await tx`update applications set seeker_seen_at = now() where id = ${id}`;
      return s;
    });
    if (!chosen) throw new ApiError(409, 'slot_gone', 'Этот вариант больше недоступен. Обновите страницу.');
    notify.slotChosen(slot);
    return { slots: await slotList(id) };
  });

  /** Выбранное время как файл для календаря */
  app.get<{ Params: { id: string } }>('/applications/:id/interview.ics', async (req, reply) => {
    const user = await requireUser(sql, req);
    const id = parse(Uuid, req.params.id);
    const who = await access(sql, id, user.id);
    const [s] = await sql<{ id: string; starts_at: Date; minutes: number; place: string; title: string; company: string; name: string }[]>`
      select s.id, s.starts_at, s.minutes, s.place, v.title, c.name as company, coalesce(nullif(a.resume->>'name', ''), 'Кандидат') as name
      from interview_slots s join applications a on a.id = s.application_id
      join vacancies v on v.id = a.vacancy_id join companies c on c.id = v.company_id
      where s.application_id = ${id} and s.chosen`;
    if (!s) throw notFound('Время интервью ещё не выбрано');
    const title = who.employer ? `Интервью: ${s.name}, ${s.title}` : `Интервью: ${s.title}, ${s.company}`;
    return reply
      .header('content-type', 'text/calendar; charset=utf-8')
      .header('content-disposition', 'attachment; filename="interview.ics"')
      .send(interviewIcs({ uid: s.id, start: s.starts_at, minutes: s.minutes, title, place: s.place, url: `${config.publicUrl}/chat/${id}` }));
  });
}
