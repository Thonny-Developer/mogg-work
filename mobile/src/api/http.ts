import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * В разработке API идёт через Metro (см. metro.config.js), поэтому адрес берём у него.
 * Для готовой сборки адрес задаёт EXPO_PUBLIC_API_URL.
 */
const BASE =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : `http://${Constants.expoConfig?.hostUri ?? 'localhost:8081'}`);

export class ApiFail extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, code = '', fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let token: string | null = null;
let onExpired = () => {};

export const setToken = (value: string | null) => {
  token = value;
};
export const onSessionExpired = (handler: () => void) => {
  onExpired = handler;
};

const TIMEOUT = 12_000;

export async function api<T = void>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  const used = token;
  try {
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      signal: abort.signal,
      credentials: 'omit',
      headers: {
        'x-client': 'mobile',
        ...(used && { authorization: `Bearer ${used}` }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
    if (res.ok) return data as T;
    if (res.status === 401 && used && used === token) onExpired();
    throw new ApiFail(res.status, data?.message ?? 'Сервер не ответил. Попробуйте ещё раз.', data?.code, data?.fields);
  } catch (e) {
    if (e instanceof ApiFail) throw e;
    throw new ApiFail(0, 'Нет связи с сервером. Проверьте интернет и повторите.');
  } finally {
    clearTimeout(timer);
  }
}
