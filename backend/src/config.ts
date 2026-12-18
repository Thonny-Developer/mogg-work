const bool = (v: string | undefined) => v === '1' || v === 'true';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  host: process.env.HOST ?? '0.0.0.0',
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://mogg:mogg@localhost:5432/mogg',
  /** Включать, когда сайт открыт по https */
  cookieSecure: bool(process.env.COOKIE_SECURE),
  seedDemo: bool(process.env.SEED_DEMO),
  demoPassword: process.env.DEMO_PASSWORD ?? '',
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER ?? '',
    password: process.env.SMTP_PASSWORD ?? '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  /** Подставляются в политику конфиденциальности и соглашение */
  legal: {
    operator: process.env.LEGAL_OPERATOR ?? '',
    contact: process.env.LEGAL_CONTACT || process.env.SMTP_USER || '',
  },
  /** Адрес сайта для ссылок в письмах */
  publicUrl: (process.env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/+$/, ''),
  /** Почты модераторов через запятую */
  adminEmails: (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
  /** Токен бота от @BotFather. Пусто — уведомлений в Telegram нет. */
  telegramToken: process.env.TELEGRAM_BOT_TOKEN ?? '',
  logLevel: process.env.LOG_LEVEL ?? 'info',
};
