const bool = (v: string | undefined) => v === '1' || v === 'true';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  host: process.env.HOST ?? '0.0.0.0',
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://mogg:mogg@localhost:5432/mogg',
  /** Включать, когда сайт открыт по https */
  cookieSecure: bool(process.env.COOKIE_SECURE),
  seedDemo: bool(process.env.SEED_DEMO),
  demoPassword: process.env.DEMO_PASSWORD ?? '',
  logLevel: process.env.LOG_LEVEL ?? 'info',
};
