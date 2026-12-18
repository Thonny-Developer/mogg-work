/** Адрес сайта для карты, разметки и превью. На сервере задаёт PUBLIC_URL. */
export const SITE = (process.env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

/** Публичное чтение API без cookie: для карты сайта, разметки и картинок */
export async function publicApi<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${process.env.API_URL ?? 'http://localhost:4000'}/api${path}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}
