import type { FastifyBaseLogger } from 'fastify';

import type { Sql } from './db.ts';
import type { Notice } from './mail.ts';

/** Вызов Bot API. В тестах подменяется. */
export type TelegramApi = (method: string, body: object) => Promise<unknown>;

export class TelegramError extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

export function httpTelegram(token: string): TelegramApi {
  return async (method, body) => {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      // Долгий опрос держит соединение до 25 секунд
      signal: AbortSignal.timeout(35_000),
    });
    const data = (await res.json()) as { ok: boolean; result?: unknown; error_code?: number; description?: string };
    if (!data.ok) throw new TelegramError(data.error_code ?? res.status, data.description ?? 'Telegram не ответил');
    return data.result;
  };
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const short = (s: string, n = 900) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** То же уведомление, что в письме, но короче: заголовок, суть и кнопка */
export function telegramText(n: Notice): { text: string; button?: { text: string; url: string } } {
  const parts = [`<b>${escape(n.title)}</b>`, escape(n.lead)];
  if (n.quote) parts.push(`<blockquote>${escape(short(n.quote))}</blockquote>`);
  for (const i of n.items ?? []) parts.push(`<a href="${escape(i.url)}">${escape(i.title)}</a>\n${escape(i.note)}`);
  // Telegram принимает в кнопке только внешние https-адреса
  const https = n.action.url.startsWith('https://');
  if (!https) parts.push(`${escape(n.action.label)}: ${escape(n.action.url)}`);
  return { text: parts.join('\n\n'), ...(https && { button: { text: n.action.label, url: n.action.url } }) };
}

type Update = { update_id: number; message?: { chat: { id: number; type: string }; from?: { id: number; username?: string }; text?: string } };

/** Имя в Telegram подходит для ссылки t.me/имя */
const username = (u?: string) => (u && /^[A-Za-z0-9_]{5,32}$/.test(u) ? u : null);

export function telegramBot(sql: Sql, api: TelegramApi | null, log: FastifyBaseLogger) {
  let name = '';
  let running = false;
  let offset = 0;
  let stopped: Promise<void> = Promise.resolve();

  const say = (chat: number | string, text: string, button?: { text: string; url: string }) =>
    api!('sendMessage', {
      chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true },
      ...(button && { reply_markup: { inline_keyboard: [[button]] } }),
    });

  /** Разбор входящего сообщения. Отдельно от опроса, чтобы тесты вызывали напрямую. */
  async function handle(u: Update) {
    const m = u.message;
    if (!m?.text || m.chat.type !== 'private') return;
    const [command, arg = ''] = m.text.trim().split(/\s+/, 2);
    const name = username(m.from?.username);
    // Имя в Telegram могли сменить: обновляем при каждом сообщении
    await sql`update users set telegram_username = ${name} where telegram_chat_id = ${m.chat.id} and telegram_username is distinct from ${name}`;
    if (command === '/start' && /^[0-9a-f-]{36}$/.test(arg)) {
      const [user] = await sql.begin(async (tx) => {
        // Один чат — один аккаунт: прежняя привязка этого чата снимается
        await tx`update users set telegram_chat_id = null, telegram_username = null where telegram_chat_id = ${m.chat.id}`;
        return tx<{ email: string }[]>`
          update users set telegram_chat_id = ${m.chat.id}, telegram_username = ${name}, telegram_link_token = null, telegram_link_expires = null
          where telegram_link_token = ${arg} and telegram_link_expires > now() returning email`;
      });
      const hint = name
        ? `Ваш Telegram @${name} подтверждён. Чтобы работодатели могли написать вам сюда, включите показ в профиле на сайте.`
        : 'Чтобы работодатели могли написать вам в Telegram, задайте имя пользователя в настройках Telegram и отправьте мне любое сообщение.';
      await say(m.chat.id, user
        ? `Готово, уведомления для ${escape(user.email)} будут приходить сюда.\n\n${hint}\n\nОтключить: /stop`
        : 'Ссылка устарела. Откройте профиль на сайте и нажмите «Подключить Telegram» ещё раз.');
      return;
    }
    if (command === '/stop') {
      const rows = await sql`update users set telegram_chat_id = null, telegram_username = null where telegram_chat_id = ${m.chat.id} returning id`;
      await say(m.chat.id, rows.length ? 'Уведомления отключены. Подключить снова можно в профиле на сайте.' : 'Этот чат не привязан к аккаунту.');
      return;
    }
    if (name) {
      const [linked] = await sql`select 1 from users where telegram_chat_id = ${m.chat.id}`;
      if (linked) return say(m.chat.id, `Имя @${name} сохранено.`);
    }
    await say(m.chat.id, 'Я присылаю уведомления Mogg Work: ответы на отклики, сообщения и новые вакансии. Подключить: профиль на сайте, кнопка «Подключить Telegram».');
  }

  async function poll() {
    while (running) {
      try {
        const updates = (await api!('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] })) as Update[];
        for (const u of updates) {
          offset = u.update_id + 1;
          await handle(u).catch((err) => log.error({ err }, 'telegram: сообщение не обработано'));
        }
      } catch (err) {
        if (!running) break;
        log.warn({ err }, 'telegram: опрос не удался, повтор через 10 с');
        await new Promise((r) => setTimeout(r, 10_000));
      }
    }
  }

  return {
    /** Бот запущен и знает своё имя: только тогда можно выдать ссылку */
    get ready() {
      return !!api && !!name;
    },
    handle,

    /** poll: false — только узнать имя, без опроса (для тестов) */
    async start({ poll: polling = true } = {}) {
      if (!api || running) return;
      const me = (await api('getMe', {}).catch((err) => log.error({ err }, 'telegram: токен не подошёл'))) as { username?: string } | undefined;
      if (!me?.username) return;
      name = me.username;
      // Вебхук и опрос не работают вместе
      if (!polling) return;
      await api('deleteWebhook', {}).catch(() => {});
      running = true;
      stopped = poll();
      log.info({ bot: name }, 'telegram: бот запущен');
    },

    async stop() {
      running = false;
      await Promise.race([stopped, new Promise((r) => setTimeout(r, 1000))]);
    },

    /** Отправка по почте пользователя. Если человек заблокировал бота, привязка снимается. */
    async notify(email: string, n: Notice) {
      if (!api) return;
      const [u] = await sql<{ chat: string | null }[]>`select telegram_chat_id::text as chat from users where email = ${email}`;
      if (!u?.chat) return;
      const { text, button } = telegramText(n);
      try {
        await say(u.chat, text, button);
      } catch (err) {
        if (err instanceof TelegramError && err.code === 403) {
          await sql`update users set telegram_chat_id = null, telegram_username = null where telegram_chat_id = ${u.chat}`;
          return;
        }
        throw err;
      }
    },

    linkUrl: (token: string) => `https://t.me/${name}?start=${token}`,
  };
}

export type TelegramBot = ReturnType<typeof telegramBot>;

/** Подтверждённый Telegram пользователя из таблицы alias, если он сам разрешил показ */
export const publicTelegram = (sql: Sql, alias: string) => sql`
  case when ${sql(`${alias}.telegram_public`)} and ${sql(`${alias}.telegram_chat_id`)} is not null
    then ${sql(`${alias}.telegram_username`)} end`;
