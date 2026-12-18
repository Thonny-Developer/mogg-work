import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyError } from 'fastify';

import { config } from './config.ts';
import type { Sql } from './db.ts';
import { ApiError } from './errors.ts';
import { LEGAL } from './legal.ts';
import { type Mailer, smtpMailer } from './mail.ts';
import { type Notifier, notifier } from './notify.ts';
import { authRoutes } from './routes/auth.ts';
import { candidateRoutes } from './routes/candidates.ts';
import { employerRoutes } from './routes/employer.ts';
import { fileRoutes } from './routes/files.ts';
import { moderationRoutes } from './routes/moderation.ts';
import { quizRoutes } from './routes/quizzes.ts';
import { reviewRoutes } from './routes/reviews.ts';
import { seekerRoutes } from './routes/seeker.ts';
import { threadRoutes } from './routes/threads.ts';
import { vacancyRoutes } from './routes/vacancies.ts';
import { httpTelegram, type TelegramApi, type TelegramBot, telegramBot } from './telegram.ts';

declare module 'fastify' {
  interface FastifyInstance {
    notices: Notifier;
    telegram: TelegramBot;
  }
}

export async function buildApp(
  sql: Sql,
  mailer: Mailer | null = smtpMailer(),
  telegramApi: TelegramApi | null = config.telegramToken ? httpTelegram(config.telegramToken) : null,
) {
  const app = Fastify({
    logger: { level: config.logLevel, redact: ['req.headers.authorization', 'req.headers.cookie'] },
    // Адрес клиента берём из заголовка только от соседей по внутренней сети (сайт, прокси)
    trustProxy: ['loopback', 'linklocal', 'uniquelocal'],
    bodyLimit: 256 * 1024,
  });

  const telegram = telegramBot(sql, telegramApi, app.log);
  app.decorate('telegram', telegram);
  const notices = notifier(sql, mailer, app.log, telegram);
  app.decorate('notices', notices);
  // Письма, начатые перед остановкой, успевают уйти
  app.addHook('onClose', async () => {
    await telegram.stop();
    await notices.idle();
  });

  app.setErrorHandler<FastifyError>((err, req, reply) => {
    if (err instanceof ApiError) {
      return reply.code(err.statusCode).send({ code: err.code, message: err.message, fields: err.fields });
    }
    const status = err.statusCode ?? 500;
    if (status === 429) return reply.code(429).send({ code: 'too_many', message: 'Слишком много попыток. Подождите минуту.' });
    if (status < 500) return reply.code(status).send({ code: 'bad_request', message: 'Запрос составлен неверно' });
    req.log.error(err);
    return reply.code(500).send({ code: 'server', message: 'Сбой на сервере. Попробуйте ещё раз.' });
  });
  app.setNotFoundHandler((_, reply) => reply.code(404).send({ code: 'not_found', message: 'Такого адреса нет' }));

  await app.register(compress, { threshold: 1024 });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });

  app.addHook('onSend', async (_, reply) => {
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    reply.header('x-content-type-options', 'nosniff');
  });

  await app.register(
    async (api) => {
      api.get('/health', { logLevel: 'silent' }, async () => {
        await sql`select 1`;
        return { ok: true };
      });
      api.get('/legal/privacy', async () => LEGAL.privacy);
      api.get('/legal/terms', async () => LEGAL.terms);
      authRoutes(api, sql, mailer, telegram);
      vacancyRoutes(api, sql);
      seekerRoutes(api, sql, notices);
      employerRoutes(api, sql, notices);
      threadRoutes(api, sql, notices);
      candidateRoutes(api, sql, notices);
      fileRoutes(api, sql);
      moderationRoutes(api, sql);
      reviewRoutes(api, sql);
      quizRoutes(api, sql);
    },
    { prefix: '/api' },
  );

  return app;
}
