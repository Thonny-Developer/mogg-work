import { randomInt, randomUUID } from 'node:crypto';

import type { FastifyBaseLogger, FastifyInstance, FastifyRequest } from 'fastify';

import { avatarUrl, checkPassword, closeSession, findUser, hashPassword, isAdmin, openSession, requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, parse } from '../errors.ts';
import { LEGAL_VERSION } from '../legal.ts';
import { CODE_MINUTES, codeLetter, type Mailer } from '../mail.ts';
import type { TelegramBot } from '../telegram.ts';
import { Credentials, Forgot, Notifications, PasswordReset, Registration, Ticket, Unsubscribe, Verification, Visibility } from '../schemas.ts';

// Подбор пароля: не больше десяти попыток в минуту с одного адреса
const limit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

// Токен в теле ответа нужен клиентам без cookie (тесты, скрипты)
const isApp = (req: FastifyRequest) => req.headers['x-client'] === 'mobile';

const MAX_ATTEMPTS = 5;
const MAX_SENDS = 5;
const RESEND_SECONDS = 60;

const newCode = () => String(randomInt(1_000_000)).padStart(6, '0');
const expired = () => new ApiError(410, 'code_expired', 'Код больше не действует. Запросите новый.');

/** Не чаще письма в минуту и не больше пяти в час на один адрес */
function checkPace(sends: number, wait: number) {
  if (wait > 0) throw new ApiError(429, 'too_soon', `Код уже отправлен. Новый можно запросить через ${wait} с.`);
  if (sends >= MAX_SENDS) throw new ApiError(429, 'too_many_codes', 'Слишком много писем на этот адрес. Попробуйте через час.');
}

export function authRoutes(app: FastifyInstance, sql: Sql, mailer: Mailer | null, telegram: TelegramBot) {
  /** Отправляет код. Без SMTP пишет его в журнал, чтобы сервис можно было запустить у себя. */
  async function sendCode(log: FastifyBaseLogger, email: string, code: string, purpose: 'signup' | 'reset' = 'signup') {
    if (!mailer) return log.warn({ email, code }, 'SMTP не настроен, код только в журнале');
    try {
      await mailer(email, codeLetter(code, purpose));
    } catch (err) {
      log.error({ err }, 'письмо с кодом не отправлено');
      throw new ApiError(502, 'mail_failed', 'Не получилось отправить письмо. Попробуйте ещё раз чуть позже.');
    }
  }

  app.post('/auth/register', limit, async (req, reply) => {
    const { email, password } = parse(Registration, req.body);
    const taken = new ApiError(409, 'email_taken', 'Такой аккаунт уже есть', { email: 'Почта занята. Попробуйте войти.' });
    if ((await sql`select 1 from users where email = ${email}`).length) throw taken;

    const code = newCode();
    const [passwordHash, codeHash] = await Promise.all([hashPassword(password), hashPassword(code)]);
    const ticket = await sql.begin(async (tx) => {
      // Два одновременных запроса не должны обойти ограничение
      await tx`select pg_advisory_xact_lock(hashtextextended(${email}, 727003))`;
      await tx`delete from signups where created_at < now() - interval '1 day'`;
      const [seen] = await tx<{ sends: number; wait: number }[]>`
        select coalesce(sum(sends), 0)::int as sends,
          coalesce(ceil(${RESEND_SECONDS} - extract(epoch from now() - max(sent_at))), 0)::int as wait
        from signups where email = ${email} and created_at > now() - interval '1 hour'`;
      checkPace(seen!.sends, seen!.wait);
      const [row] = await tx<{ id: string }[]>`
        insert into signups (email, password_hash, code_hash, terms) values (${email}, ${passwordHash}, ${codeHash}, ${LEGAL_VERSION})
        returning id`;
      return row!.id;
    });
    try {
      await sendCode(req.log, email, code);
    } catch (err) {
      await sql`delete from signups where id = ${ticket}`;
      throw err;
    }
    return reply.code(202).send({ ticket, email, resendIn: RESEND_SECONDS });
  });

  app.post('/auth/resend', limit, async (req) => {
    const { ticket } = parse(Ticket, req.body);
    const code = newCode();
    const codeHash = await hashPassword(code);
    const email = await sql.begin(async (tx) => {
      const [row] = await tx<{ email: string }[]>`select email from signups where id = ${ticket}`;
      if (!row) throw expired();
      await tx`select pg_advisory_xact_lock(hashtextextended(${row.email}, 727003))`;
      const [seen] = await tx<{ sends: number; wait: number }[]>`
        select sum(sends)::int as sends, ceil(${RESEND_SECONDS} - extract(epoch from now() - max(sent_at)))::int as wait
        from signups where email = ${row.email}`;
      checkPace(seen!.sends, seen!.wait);
      await tx`update signups set code_hash = ${codeHash}, attempts = 0, sends = sends + 1, sent_at = now() where id = ${ticket}`;
      return row.email;
    });
    await sendCode(req.log, email, code);
    return { ticket, email, resendIn: RESEND_SECONDS };
  });

  app.post('/auth/verify', limit, async (req, reply) => {
    const { ticket, code } = parse(Verification, req.body);
    // Попытка списывается до проверки, поэтому пачка параллельных запросов не даст лишних
    const [row] = await sql<{ email: string; code_hash: string; password_hash: string; terms: string; attempts: number }[]>`
      update signups set attempts = attempts + 1
      where id = ${ticket} and attempts < ${MAX_ATTEMPTS} and sent_at > now() - make_interval(mins => ${CODE_MINUTES})
      returning email, code_hash, password_hash, terms, attempts`;
    if (!row) throw expired();
    if (!(await checkPassword(code, row.code_hash))) {
      if (row.attempts >= MAX_ATTEMPTS) throw expired();
      throw new ApiError(400, 'bad_code', 'Код не подошёл', { code: 'Код не подошёл. Проверьте цифры в последнем письме.' });
    }
    const user = await sql.begin(async (tx) => {
      const [created] = await tx<{ id: string; email: string }[]>`
        insert into users (email, password_hash, terms, terms_at) values (${row.email}, ${row.password_hash}, ${row.terms}, now())
        on conflict (email) do nothing returning id, email`;
      await tx`delete from signups where email = ${row.email}`;
      return created;
    });
    if (!user) throw new ApiError(409, 'email_taken', 'Такой аккаунт уже есть. Войдите в него.');
    const token = await openSession(sql, reply, user.id);
    return reply.code(201).send({ user: { ...user, avatar: null, admin: isAdmin(user.email) }, ...(isApp(req) && { token }) });
  });

  app.post('/auth/login', limit, async (req, reply) => {
    const { email, password } = parse(Credentials, req.body);
    const [row] = await sql<{ id: string; email: string; password_hash: string; avatar: string | null; banned: boolean }[]>`
      select id, email, password_hash, ${avatarUrl(sql, 'users')} as avatar, banned_at is not null as banned
      from users where email = ${email}`;
    if (!(await checkPassword(password, row?.password_hash)) || !row) {
      throw new ApiError(401, 'bad_credentials', 'Почта или пароль не подошли');
    }
    if (row.banned) throw new ApiError(403, 'banned', 'Аккаунт заблокирован за нарушение правил');
    const token = await openSession(sql, reply, row.id);
    return { user: { id: row.id, email: row.email, avatar: row.avatar, admin: isAdmin(row.email) }, ...(isApp(req) && { token }) };
  });

  app.post('/auth/logout', async (req, reply) => {
    await closeSession(sql, req, reply);
    return reply.code(204).send();
  });

  app.get('/auth/me', async (req) => ({ user: await findUser(sql, req) }));

  /**
   * Код для нового пароля. Ответ одинаковый, есть аккаунт или нет: по нему нельзя узнать, зарегистрирована ли почта.
   * Для чужой почты билет выдуманный и письмо не уходит.
   */
  app.post('/auth/forgot', limit, async (req, reply) => {
    const { email } = parse(Forgot, req.body);
    const code = newCode();
    const codeHash = await hashPassword(code);
    const ticket = await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtextextended(${email}, 727004))`;
      await tx`delete from password_resets where created_at < now() - interval '1 day'`;
      const [seen] = await tx<{ sends: number; wait: number }[]>`
        select coalesce(sum(sends), 0)::int as sends,
          coalesce(ceil(${RESEND_SECONDS} - extract(epoch from now() - max(sent_at))), 0)::int as wait
        from password_resets where email = ${email} and created_at > now() - interval '1 hour'`;
      checkPace(seen!.sends, seen!.wait);
      const [user] = await tx<{ id: string }[]>`select id from users where email = ${email}`;
      if (!user) return null;
      const [row] = await tx<{ id: string }[]>`
        insert into password_resets (user_id, email, code_hash) values (${user.id}, ${email}, ${codeHash}) returning id`;
      return row!.id;
    });
    if (!ticket) return reply.code(202).send({ ticket: randomUUID(), email, resendIn: RESEND_SECONDS });
    try {
      await sendCode(req.log, email, code, 'reset');
    } catch (err) {
      await sql`delete from password_resets where id = ${ticket}`;
      throw err;
    }
    return reply.code(202).send({ ticket, email, resendIn: RESEND_SECONDS });
  });

  app.post('/auth/forgot/resend', limit, async (req) => {
    const { ticket } = parse(Ticket, req.body);
    const code = newCode();
    const codeHash = await hashPassword(code);
    const email = await sql.begin(async (tx) => {
      const [row] = await tx<{ email: string }[]>`select email from password_resets where id = ${ticket}`;
      if (!row) throw expired();
      await tx`select pg_advisory_xact_lock(hashtextextended(${row.email}, 727004))`;
      const [seen] = await tx<{ sends: number; wait: number }[]>`
        select sum(sends)::int as sends, ceil(${RESEND_SECONDS} - extract(epoch from now() - max(sent_at)))::int as wait
        from password_resets where email = ${row.email}`;
      checkPace(seen!.sends, seen!.wait);
      await tx`update password_resets set code_hash = ${codeHash}, attempts = 0, sends = sends + 1, sent_at = now() where id = ${ticket}`;
      return row.email;
    });
    await sendCode(req.log, email, code, 'reset');
    return { ticket, email, resendIn: RESEND_SECONDS };
  });

  /** Новый пароль закрывает все прежние сессии: если пароль украли, чужой вход больше не работает */
  app.post('/auth/reset', limit, async (req, reply) => {
    const { ticket, code, password } = parse(PasswordReset, req.body);
    const [row] = await sql<{ user_id: string; code_hash: string; attempts: number }[]>`
      update password_resets set attempts = attempts + 1
      where id = ${ticket} and attempts < ${MAX_ATTEMPTS} and sent_at > now() - make_interval(mins => ${CODE_MINUTES})
      returning user_id, code_hash, attempts`;
    if (!row) throw expired();
    if (!(await checkPassword(code, row.code_hash))) {
      if (row.attempts >= MAX_ATTEMPTS) throw expired();
      throw new ApiError(400, 'bad_code', 'Код не подошёл', { code: 'Код не подошёл. Проверьте цифры в последнем письме.' });
    }
    const hash = await hashPassword(password);
    const [user] = await sql.begin(async (tx) => {
      await tx`delete from sessions where user_id = ${row.user_id}`;
      await tx`delete from password_resets where user_id = ${row.user_id}`;
      return tx<{ id: string; email: string; avatar: string | null }[]>`
        update users set password_hash = ${hash} where id = ${row.user_id}
        returning id, email, ${avatarUrl(sql, 'users')} as avatar`;
    });
    const token = await openSession(sql, reply, user!.id);
    return { user: { ...user!, admin: isAdmin(user!.email) }, ...(isApp(req) && { token }) };
  });

  /** Telegram: включён ли бот на сервере и привязан ли чат */
  app.get('/me/telegram', async (req) => {
    const user = await requireUser(sql, req);
    const [row] = await sql<{ linked: boolean; username: string | null; public: boolean }[]>`
      select telegram_chat_id is not null as linked, telegram_username as username, telegram_public as public from users where id = ${user.id}`;
    return { enabled: telegram.ready, linked: !!row?.linked, username: row?.linked ? row.username : null, public: !!row?.public };
  });

  /** Ссылка на бота с одноразовым кодом. Код живёт 15 минут. */
  app.post('/me/telegram/link', limit, async (req) => {
    const user = await requireUser(sql, req);
    const token = randomUUID();
    if (!telegram.ready) throw new ApiError(503, 'telegram_off', 'Уведомления в Telegram на этом сервере не настроены');
    await sql`update users set telegram_link_token = ${token}, telegram_link_expires = now() + interval '15 minutes' where id = ${user.id}`;
    return { url: telegram.linkUrl(token) };
  });

  app.delete('/me/telegram', limit, async (req, reply) => {
    const user = await requireUser(sql, req);
    await sql`update users set telegram_chat_id = null, telegram_username = null, telegram_link_token = null where id = ${user.id}`;
    return reply.code(204).send();
  });

  /** Показывать ли подтверждённый Telegram в резюме и переписке */
  app.put('/me/telegram/visibility', limit, async (req) => {
    const user = await requireUser(sql, req);
    const { open } = parse(Visibility, req.body);
    await sql`update users set telegram_public = ${open} where id = ${user.id}`;
    return { public: open };
  });

  app.get('/me/notifications', async (req) => {
    const user = await requireUser(sql, req);
    const [row] = await sql`
      select notify_status as status, notify_messages as messages, notify_searches as searches from users where id = ${user.id}`;
    return row;
  });

  app.put('/me/notifications', limit, async (req) => {
    const user = await requireUser(sql, req);
    const n = parse(Notifications, req.body);
    const [row] = await sql`
      update users set notify_status = ${n.status}, notify_messages = ${n.messages}, notify_searches = ${n.searches}
      where id = ${user.id} returning notify_status as status, notify_messages as messages, notify_searches as searches`;
    return row;
  });

  /** Отписка по ссылке из письма, без входа. Токен знает только получатель письма. */
  app.post('/unsubscribe', limit, async (req) => {
    const { t, k } = parse(Unsubscribe, req.query);
    const off = (kind: string) => sql`${sql(`notify_${kind}`)} = ${k === 'all' || k === kind ? false : sql(`notify_${kind}`)}`;
    const [row] = await sql`
      update users set ${off('status')}, ${off('messages')}, ${off('searches')}
      where unsubscribe_token = ${t} returning email`;
    if (!row) throw new ApiError(404, 'not_found', 'Ссылка устарела. Отключите письма в профиле.');
    return { kind: k };
  });
}
