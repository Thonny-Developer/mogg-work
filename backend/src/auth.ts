import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import type { FastifyReply, FastifyRequest } from 'fastify';

import { config } from './config.ts';
import type { Sql } from './db.ts';
import { ApiError } from './errors.ts';

export const COOKIE = 'mogg_session';
const DAYS = 30;

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

// Сравнение с пустышкой уравнивает время ответа для несуществующей почты
const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function checkPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [salt = '', hash = ''] = (stored ?? DUMMY).split(':');
  const ok = timingSafeEqual(await derive(password, Buffer.from(salt, 'hex'), 64), Buffer.from(hash, 'hex'));
  return ok && stored !== undefined;
}

const digest = (token: string) => createHash('sha256').update(token).digest();

export async function openSession(sql: Sql, reply: FastifyReply, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await sql`delete from sessions where user_id = ${userId} and expires_at < now()`;
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${digest(token)}, ${userId}, ${expires})`;
  reply.setCookie(COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, expires });
  return token;
}

function readToken(req: FastifyRequest): string | undefined {
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7) : req.cookies[COOKIE];
}

export async function closeSession(sql: Sql, req: FastifyRequest, reply: FastifyReply) {
  const token = readToken(req);
  if (token) await sql`delete from sessions where token_hash = ${digest(token)}`;
  reply.clearCookie(COOKIE, { path: '/' });
}

export type User = { id: string; email: string; avatar: string | null; admin: boolean };

export const isAdmin = (email: string) => config.adminEmails.includes(email);

/** Адрес аватарки пользователя из таблицы с именем alias */
export const avatarUrl = (sql: Sql, alias: string) =>
  sql`case when ${sql(`${alias}.avatar_id`)} is null then null else '/api/files/' || ${sql(`${alias}.avatar_id`)} end`;

export async function findUser(sql: Sql, req: FastifyRequest): Promise<User | null> {
  const token = readToken(req);
  if (!token) return null;
  const [user] = await sql<Omit<User, 'admin'>[]>`
    select u.id, u.email, ${avatarUrl(sql, 'u')} as avatar from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${digest(token)} and s.expires_at > now() and u.banned_at is null`;
  return user ? { ...user, admin: isAdmin(user.email) } : null;
}

export async function requireUser(sql: Sql, req: FastifyRequest): Promise<User> {
  const user = await findUser(sql, req);
  if (!user) throw new ApiError(401, 'unauthorized', 'Войдите, чтобы продолжить');
  return user;
}

export async function requireAdmin(sql: Sql, req: FastifyRequest): Promise<User> {
  const user = await requireUser(sql, req);
  if (!user.admin) throw new ApiError(403, 'forbidden', 'Раздел только для модераторов');
  return user;
}
