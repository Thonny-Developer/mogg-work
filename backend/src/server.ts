import { buildApp } from './app.ts';
import { config } from './config.ts';
import { connect, migrate } from './db.ts';
import { seed } from './seed.ts';

const sql = connect(config.databaseUrl);
const app = await buildApp(sql);

const applied = await migrate(sql);
if (applied.length) app.log.info({ applied }, 'миграции применены');
if (config.seedDemo && (await seed(sql, config.demoPassword))) app.log.info('демо-данные добавлены');

await app.listen({ port: config.port, host: config.host });
await app.telegram.start();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await sql.end({ timeout: 5 });
    process.exit(0);
  });
}
