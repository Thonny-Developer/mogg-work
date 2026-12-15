import type { FastifyInstance, FastifyRequest } from 'fastify';

import { checkPassword, closeSession, findUser, hashPassword, openSession } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, parse } from '../errors.ts';
import { Credentials } from '../schemas.ts';

// Подбор пароля: не больше десяти попыток в минуту с одного адреса
const limit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

// Сайт живёт на cookie и не должен видеть токен в JS, приложению он нужен явно
const isApp = (req: FastifyRequest) => req.headers['x-client'] === 'mobile';

export function authRoutes(app: FastifyInstance, sql: Sql) {
  app.post('/auth/register', limit, async (req, reply) => {
    const { email, password } = parse(Credentials, req.body);
    const [user] = await sql<{ id: string; email: string }[]>`
      insert into users (email, password_hash) values (${email}, ${await hashPassword(password)})
      on conflict (email) do nothing returning id, email`;
    if (!user) throw new ApiError(409, 'email_taken', 'Такой аккаунт уже есть', { email: 'Почта занята. Попробуйте войти.' });
    const token = await openSession(sql, reply, user.id);
    return reply.code(201).send({ user, ...(isApp(req) && { token }) });
  });

  app.post('/auth/login', limit, async (req, reply) => {
    const { email, password } = parse(Credentials, req.body);
    const [row] = await sql<{ id: string; email: string; password_hash: string }[]>`
      select id, email, password_hash from users where email = ${email}`;
    if (!(await checkPassword(password, row?.password_hash)) || !row) {
      throw new ApiError(401, 'bad_credentials', 'Почта или пароль не подошли');
    }
    const token = await openSession(sql, reply, row.id);
    return { user: { id: row.id, email: row.email }, ...(isApp(req) && { token }) };
  });

  app.post('/auth/logout', async (req, reply) => {
    await closeSession(sql, req, reply);
    return reply.code(204).send();
  });

  app.get('/auth/me', async (req) => ({ user: await findUser(sql, req) }));
}
