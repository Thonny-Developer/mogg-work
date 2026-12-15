import { api, ApiFail, onSessionExpired, setToken } from '@/api/http';
import { queryClient } from '@/api/query';
import type { Resume, User } from '@/data/types';

import { useStore } from './index';
import { useAuth } from './auth';
import { readSession, type Session, writeSession } from './secret';

let started = false;

const loadResume = () => api<{ resume: Resume | null }>('GET', '/me/resume');

/** Отправляет резюме, если на телефоне есть несохранённые на сервере правки */
export async function pushResume(): Promise<void> {
  const { resume, resumeDirty } = useStore.getState();
  if (!resumeDirty || !useAuth.getState().user) return;
  await api('PUT', '/me/resume', resume);
  // Пока шёл запрос, человек мог написать ещё
  if (useStore.getState().resume === resume) useStore.setState({ resumeDirty: false });
}

export type Sent = { ticket: string; email: string; resendIn: number };

export const signIn = async (email: string, password: string) => enter(await api<Session>('POST', '/auth/login', { email, password }));
/** Аккаунт появится только после кода из письма */
export const signUp = (email: string, password: string, accept: boolean) =>
  api<Sent>('POST', '/auth/register', { email, password, accept });
export const resendCode = (ticket: string) => api<Sent>('POST', '/auth/resend', { ticket });
export const confirmCode = async (ticket: string, code: string) =>
  enter(await api<Session>('POST', '/auth/verify', { ticket, code }));

async function enter(session: Session): Promise<void> {
  setToken(session.token);
  await writeSession({ token: session.token, user: session.user });
  queryClient.removeQueries({ queryKey: ['vacancy'] });
  useAuth.setState({ user: session.user });
  // Резюме аккаунта важнее черновика гостя. Если в аккаунте пусто, черновик переезжает туда.
  try {
    const { resume } = await loadResume();
    if (resume) useStore.setState({ resume, resumeDirty: false });
    else await pushResume();
  } catch {
    // Вход состоялся, резюме догонит при следующей правке или запуске
  }
}

function forget() {
  setToken(null);
  useAuth.setState({ user: null });
  for (const key of ['applications', 'my-vacancies', 'applicants', 'vacancy']) queryClient.removeQueries({ queryKey: [key] });
  return writeSession(null);
}

export async function leave(): Promise<void> {
  // Без связи не выходим: иначе пропадут правки резюме, которых ещё нет на сервере
  await pushResume().catch((e) => {
    if (e instanceof ApiFail && e.status === 0) throw e;
  });
  await api('POST', '/auth/logout').catch(() => {});
  await forget();
  useStore.getState().clearResume();
}

async function refreshResume() {
  if (useStore.getState().resumeDirty) return pushResume();
  const { resume } = await loadResume();
  if (resume && !useStore.getState().resumeDirty) useStore.setState({ resume });
}

/** Один раз при запуске, после чтения хранилища */
export async function startSession(): Promise<void> {
  if (started) return;
  started = true;
  onSessionExpired(() => void forget());
  const session = await readSession();
  if (session) setToken(session.token);
  useAuth.setState({ user: (session?.user as User | undefined) ?? null, ready: true });
  if (session) refreshResume().catch(() => {});

  let timer: ReturnType<typeof setTimeout> | undefined;
  useStore.subscribe((s, prev) => {
    if (s.resume === prev.resume || !s.resumeDirty) return;
    clearTimeout(timer);
    timer = setTimeout(() => pushResume().catch(() => {}), 1200);
  });
}
