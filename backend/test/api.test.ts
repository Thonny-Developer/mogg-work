// Нужна пустая база: TEST_DATABASE_URL=postgres://... npm test. Схема public в ней будет пересоздана.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.LOG_LEVEL = 'silent';
const url = process.env.TEST_DATABASE_URL;
if (!url?.includes('test')) throw new Error('Задайте TEST_DATABASE_URL, в имени базы должно быть test');

const { buildApp } = await import('../src/app.ts');
const { connect, migrate } = await import('../src/db.ts');
const { seed, DEMO_EMPLOYER, DEMO_SEEKER } = await import('../src/seed.ts');

const sql = connect(url);
const letters: { to: string; code: string }[] = [];
let mailDown = false;
const app = await buildApp(sql, async (to, letter) => {
  if (mailDown) throw new Error('SMTP недоступен');
  const code = letter.subject.slice(0, 6);
  assert.ok(letter.html.includes(code) && letter.text.includes(code));
  letters.push({ to, code });
});

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
let ip = 1;
async function call(method: Method, path: string, body?: object, token?: string) {
  const res = await app.inject({
    method, url: `/api${path}`, remoteAddress: `8.8.0.${ip}`,
    headers: { 'x-client': 'mobile', ...(token && { authorization: `Bearer ${token}` }) },
    ...(body && { payload: body }),
  });
  return { status: res.statusCode, body: res.body ? res.json() : null, res };
}
async function signup(email: string) {
  const { ticket } = (await call('POST', '/auth/register', { email, password: 'secret-123', accept: true })).body;
  return call('POST', '/auth/verify', { ticket, code: letters.at(-1)!.code });
}
const login = async (email: string) => (await call('POST', '/auth/login', { email, password: 'demo-pass-1' })).body.token as string;

before(async () => {
  await sql.unsafe('drop schema public cascade; create schema public');
  assert.deepEqual(await migrate(sql), ['001_init.sql', '002_signups.sql']);
  assert.deepEqual(await migrate(sql), []);
  assert.equal(await seed(sql, 'demo-pass-1'), true);
  assert.equal(await seed(sql, 'demo-pass-1'), false);
});
after(async () => {
  await app.close();
  await sql.end();
});

const RESUME = {
  name: 'Әлия', position: 'Тестировщик', city: 'Алматы', salary: '500', contact: 'a@b.kz', about: '', education: '',
  skills: ['QA'], experience: [],
};
const VACANCY = {
  company: 'Жұлдыз', title: 'QA-инженер', from: 400, to: 700, city: 'Алматы', format: 'office', level: 'middle',
  stack: ['QA'], about: 'Проверять приложение перед каждым релизом.', tasks: ['Писать сценарии'], needs: [],
};

test('поиск: фильтры, гистограмма и постраничная выдача', async () => {
  const all = (await call('GET', '/vacancies?limit=300')).body;
  assert.equal(all.total, 22);
  assert.equal(all.histogram.reduce((a: number, b: number) => a + b), 22);
  assert.equal(all.items[0].about, undefined);

  const rich = (await call('GET', '/vacancies?min=1400&stack=React')).body;
  assert.equal(rich.total, 2);
  assert.ok(rich.items.every((v: { to: number; stack: string[] }) => v.to >= 1400 && v.stack.includes('React')));
  assert.equal(rich.histogram.reduce((a: number, b: number) => a + b), 4);

  const page = (await call('GET', '/vacancies?limit=5&offset=20')).body;
  assert.equal(page.items.length, 2);
  assert.equal((await call('GET', `/vacancies?q=${encodeURIComponent('ТЕНГРИ go-раз')}`)).body.total, 1);
  assert.equal((await call('GET', '/vacancies?q=%25')).body.total, 0);
  assert.equal((await call('GET', '/vacancies?stack=COBOL')).status, 400);
});

test('регистрация, вход и выход', async () => {
  ip++;
  const bad = await call('POST', '/auth/register', { email: 'x', password: '1' });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['accept', 'email', 'password']);

  const ok = await signup(' New@Mail.kz ');
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.email, 'new@mail.kz');
  assert.match(String(ok.res.headers['set-cookie']), /HttpOnly; SameSite=Lax/);
  assert.equal((await call('POST', '/auth/register', { email: 'new@mail.kz', password: 'secret-123', accept: true })).status, 409);
  assert.equal((await call('POST', '/auth/login', { email: 'new@mail.kz', password: 'wrong-pass' })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'none@mail.kz', password: 'wrong-pass' })).status, 401);

  assert.equal((await call('GET', '/auth/me', undefined, ok.body.token)).body.user.email, 'new@mail.kz');
  assert.equal((await call('POST', '/auth/logout', undefined, ok.body.token)).status, 204);
  assert.equal((await call('GET', '/auth/me', undefined, ok.body.token)).body.user, null);

  const web = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'new@mail.kz', password: 'secret-123' } });
  assert.equal(web.json().token, undefined);
});

test('код из письма', async () => {
  ip++;
  const email = 'code@mail.kz';
  const form = { email, password: 'secret-123', accept: true };
  const { ticket, resendIn } = (await call('POST', '/auth/register', form)).body;
  const first = letters.at(-1)!;
  assert.equal(first.to, email);
  assert.match(first.code, /^\d{6}$/);
  assert.equal(resendIn, 60);
  // До подтверждения аккаунта нет, второе письмо сразу не уходит
  assert.equal((await call('POST', '/auth/login', form)).status, 401);
  assert.equal((await call('POST', '/auth/register', form)).body.code, 'too_soon');
  assert.equal((await call('POST', '/auth/resend', { ticket })).body.code, 'too_soon');

  const wrong = first.code === '000000' ? '000001' : '000000';
  ip++;
  const tries = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/auth/verify', { ticket, code: wrong })));
  assert.equal(tries.filter((t) => t.body.code === 'bad_code').length, 4);
  assert.equal((await call('POST', '/auth/verify', { ticket, code: first.code })).status, 410);

  ip++;
  await sql`update signups set sent_at = now() - interval '2 minutes'`;
  assert.equal((await call('POST', '/auth/resend', { ticket })).status, 200);
  await sql`update signups set sent_at = now() - interval '11 minutes'`;
  assert.equal((await call('POST', '/auth/verify', { ticket, code: letters.at(-1)!.code })).status, 410);
  await call('POST', '/auth/resend', { ticket });
  const done = await call('POST', '/auth/verify', { ticket, code: letters.at(-1)!.code });
  assert.equal(done.status, 201);
  assert.equal((await sql`select terms from users where email = ${email}`)[0]!.terms.length, 10);
  assert.equal((await sql`select 1 from signups where email = ${email}`).length, 0);
});

test('письмо не ушло: можно сразу повторить', async () => {
  ip++;
  const form = { email: 'down@mail.kz', password: 'secret-123', accept: true };
  mailDown = true;
  assert.equal((await call('POST', '/auth/register', form)).body.code, 'mail_failed');
  mailDown = false;
  assert.equal((await call('POST', '/auth/register', form)).status, 202);
  for (const doc of ['privacy', 'terms']) assert.ok((await call('GET', `/legal/${doc}`)).body.sections.length > 5);
});

test('подбор пароля ограничен', async () => {
  ip++;
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await call('POST', '/auth/login', { email: 'q@q.kz', password: 'wrong-pass' })).status);
  assert.deepEqual(codes.slice(-2), [401, 429]);
});

test('путь целиком: вакансия, отклик, статус, снятие', async () => {
  ip++;
  const employer = (await signup('boss@mail.kz')).body.token;
  const seeker = (await signup('aliya@mail.kz')).body.token;
  const stranger = await login(DEMO_EMPLOYER);

  assert.equal((await call('POST', '/vacancies', VACANCY)).status, 401);
  const wrong = await call('POST', '/vacancies', { ...VACANCY, to: 100, stack: [] }, employer);
  assert.ok(wrong.body.fields.stack);
  const { id } = (await call('POST', '/vacancies', VACANCY, employer)).body;
  assert.equal((await call('GET', `/vacancies/${id}`, undefined, employer)).body.mine, true);
  assert.equal((await call('GET', `/vacancies/${id}`)).body.mine, false);

  assert.equal((await call('POST', `/vacancies/${id}/apply`, undefined, employer)).body.code, 'own');
  assert.equal((await call('POST', `/vacancies/${id}/apply`, undefined, seeker)).body.code, 'resume_incomplete');
  assert.equal((await call('PUT', '/me/resume', RESUME, seeker)).status, 200);
  const first = await call('POST', `/vacancies/${id}/apply`, undefined, seeker);
  const again = await call('POST', `/vacancies/${id}/apply`, undefined, seeker);
  assert.equal(first.status, 201);
  assert.equal(first.body.id, again.body.id);

  assert.equal((await call('GET', `/me/vacancies/${id}/applications`, undefined, stranger)).status, 404);
  const inbox = (await call('GET', `/me/vacancies/${id}/applications`, undefined, employer)).body;
  assert.equal(inbox.items[0].resume.name, 'Әлия');
  const patch = (status: string, token: string) => call('PATCH', `/applications/${first.body.id}`, { status }, token);
  assert.equal((await patch('interview', stranger)).status, 404);
  assert.equal((await patch('interview', seeker)).status, 404);
  assert.equal((await patch('viewed', employer)).body.status, 'viewed');
  assert.equal((await patch('interview', employer)).body.status, 'interview');
  assert.equal((await patch('viewed', employer)).body.status, 'interview');

  const mine = (await call('GET', '/me/applications', undefined, seeker)).body.items;
  assert.equal(mine[0].status, 'interview');
  assert.equal(mine[0].vacancy.company.name, 'Жұлдыз');
  assert.equal((await call('GET', '/me/vacancies', undefined, employer)).body.items[0].applications, 1);

  assert.equal((await call('DELETE', `/vacancies/${id}`, undefined, stranger)).status, 404);
  assert.equal((await call('DELETE', `/vacancies/${id}`, undefined, employer)).status, 204);
  assert.equal((await call('GET', '/vacancies?limit=300')).body.total, 22);
  assert.equal((await call('GET', '/me/applications', undefined, seeker)).body.items[0].vacancy.closed, true);
  assert.equal((await call('DELETE', `/me/applications/${first.body.id}`, undefined, stranger)).status, 404);
  assert.equal((await call('DELETE', `/me/applications/${first.body.id}`, undefined, seeker)).status, 204);
});

test('демо-соискатель видит все четыре статуса', async () => {
  ip++;
  const items = (await call('GET', '/me/applications', undefined, await login(DEMO_SEEKER))).body.items;
  assert.deepEqual(items.map((a: { status: string }) => a.status).sort(), ['interview', 'rejected', 'sent', 'viewed']);
});
