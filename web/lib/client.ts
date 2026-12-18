export class ApiFail extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = '',
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function send<T = void>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiFail(0, 'Нет связи с сервером. Проверьте интернет и повторите.');
  }
  const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) throw new ApiFail(res.status, data?.message ?? 'Сервер не ответил. Попробуйте ещё раз.', data?.code, data?.fields);
  return data as T;
}

/** Только внутренние адреса: ссылка не должна увести на чужой сайт */
export const safeNext = (next: string | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : '/');

/** Отправляет файл телом запроса. Тип берётся из файла, сервер всё равно проверит содержимое. */
export async function upload<T>(method: 'PUT' | 'POST', path: string, file: Blob): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, headers: { 'content-type': file.type || 'application/octet-stream' }, body: file });
  } catch {
    throw new ApiFail(0, 'Нет связи с сервером. Проверьте интернет и повторите.');
  }
  const data = await res.json().catch(() => undefined);
  if (!res.ok) throw new ApiFail(res.status, data?.message ?? (res.status === 413 ? 'Файл слишком большой' : 'Не получилось загрузить файл'), data?.code);
  return data as T;
}
