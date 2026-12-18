// Нужна пустая база: TEST_DATABASE_URL=postgres://... npm test. Схема public в ней будет пересоздана.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.LOG_LEVEL = 'silent';
process.env.ADMIN_EMAILS = 'mod@mail.kz';
const url = process.env.TEST_DATABASE_URL;
if (!url?.includes('test')) throw new Error('Задайте TEST_DATABASE_URL, в имени базы должно быть test');

const { buildApp } = await import('../src/app.ts');
const { connect, migrate } = await import('../src/db.ts');
const { seed, DEMO_EMPLOYER, DEMO_SEEKER } = await import('../src/seed.ts');

const sql = connect(url);
const letters: { to: string; code: string }[] = [];
const notices: { to: string; subject: string; text: string; unsubscribe?: string }[] = [];
let mailDown = false;
// Поддельный Bot API: запоминает отправленное, на 403 имитирует заблокированного бота
const tg: { chat: number | string; text: string; button?: string }[] = [];
let tgBlocked = false;
const { TelegramError } = await import('../src/telegram.ts');
const telegramApi = async (method: string, input: object) => {
  const body = input as Record<string, unknown>;
  if (method === 'getMe') return { username: 'mogg_test_bot' };
  if (method === 'sendMessage') {
    if (tgBlocked) throw new TelegramError(403, 'Forbidden: bot was blocked by the user');
    const kb = body.reply_markup as { inline_keyboard: { url: string }[][] } | undefined;
    tg.push({ chat: body.chat_id as number, text: body.text as string, button: kb?.inline_keyboard[0]?.[0]?.url });
  }
  return true;
};
const app = await buildApp(sql, async (to, letter) => {
  if (mailDown) throw new Error('SMTP недоступен');
  if (!/^\d{6} /.test(letter.subject)) {
    assert.ok(!/<script/i.test(letter.html));
    notices.push({ to, subject: letter.subject, text: letter.text, unsubscribe: letter.unsubscribe });
    return;
  }
  const code = letter.subject.slice(0, 6);
  assert.ok(letter.html.includes(code) && letter.text.includes(code));
  letters.push({ to, code });
}, telegramApi);
await app.telegram.start({ poll: false });

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
let ip = 1;
async function call(method: Method, path: string, body?: object | Buffer, token?: string, type?: string) {
  const res = await app.inject({
    method, url: `/api${path}`, remoteAddress: `8.8.0.${ip}`,
    headers: { 'x-client': 'mobile', ...(token && { authorization: `Bearer ${token}` }), ...(type && { 'content-type': type }) },
    ...(body && { payload: body }),
  });
  const json = String(res.headers['content-type']).startsWith('application/json');
  return { status: res.statusCode, body: res.body && json ? res.json() : null, res };
}
async function signup(email: string) {
  const { ticket } = (await call('POST', '/auth/register', { email, password: 'secret-123', accept: true })).body;
  return call('POST', '/auth/verify', { ticket, code: letters.at(-1)!.code });
}
const login = async (email: string) => (await call('POST', '/auth/login', { email, password: 'demo-pass-1' })).body.token as string;

before(async () => {
  await sql.unsafe('drop schema public cascade; create schema public');
  assert.deepEqual(await migrate(sql), ['001_init.sql', '002_signups.sql', '003_features.sql', '004_profile.sql', '005_account.sql', '006_moderation.sql', '007_reviews.sql', '008_telegram.sql', '009_quizzes.sql', '010_telegram_public.sql']);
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

test('похожие вакансии', async () => {
  const { items } = (await call('GET', `/vacancies?stack=React&limit=1`)).body;
  const similar = (await call('GET', `/vacancies/${items[0].id}/similar`)).body.items;
  assert.ok(similar.length > 0 && similar.length <= 4);
  assert.ok(similar.every((v: { id: string; stack: string[] }) => v.id !== items[0].id && v.stack.some((s) => items[0].stack.includes(s))));
  assert.equal((await call('GET', '/vacancies/00000000-0000-4000-8000-000000000000/similar')).body.items.length, 0);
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

  const edited = { ...VACANCY, title: 'QA-инженер, правка', to: 900, tasks: ['Писать сценарии', 'Учить новичков'] };
  assert.equal((await call('PUT', `/vacancies/${id}`, edited, stranger)).status, 404);
  assert.ok((await call('PUT', `/vacancies/${id}`, { ...edited, to: 1 }, employer)).body.fields.to);
  assert.equal((await call('PUT', `/vacancies/${id}`, edited, employer)).status, 200);
  const after = (await call('GET', `/vacancies/${id}`)).body;
  assert.equal(after.title, 'QA-инженер, правка');
  assert.equal(after.to, 900);
  assert.deepEqual(after.tasks, edited.tasks);
  assert.equal((await call('GET', `/vacancies?q=${encodeURIComponent('правка')}`)).body.total, 1);

  assert.equal((await call('DELETE', `/vacancies/${id}`, undefined, stranger)).status, 404);
  assert.equal((await call('DELETE', `/vacancies/${id}`, undefined, employer)).status, 204);
  assert.equal((await call('PUT', `/vacancies/${id}`, edited, employer)).status, 404);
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

test('переписка, решение с шаблоном и письма', async () => {
  ip++;
  const employer = (await signup('hr@mail.kz')).body.token;
  const seeker = (await signup('dana@mail.kz')).body.token;
  const stranger = await login(DEMO_SEEKER);
  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, employer)).body;
  await call('PUT', '/me/resume', { ...RESUME, name: 'Дана', contact: 'dana@mail.kz' }, seeker);
  const { id } = (await call('POST', `/vacancies/${vacancy}/apply`, { letter: 'Давно слежу за вашим продуктом.' }, seeker)).body;
  // Повтор не дублирует письмо
  assert.equal((await call('POST', `/vacancies/${vacancy}/apply`, { letter: 'Ещё раз' }, seeker)).status, 200);

  // Просмотры: свои не считаются
  await call('GET', `/vacancies/${vacancy}`, undefined, employer);
  await call('GET', `/vacancies/${vacancy}`, undefined, seeker);
  await call('GET', `/vacancies/${vacancy}`);
  const inbox = (await call('GET', `/me/vacancies/${vacancy}/applications`, undefined, employer)).body;
  assert.equal(inbox.views.total, 2);
  assert.equal(inbox.views.days.length, 14);
  assert.equal(inbox.views.days.at(-1), 2);
  assert.equal(inbox.items[0].letter, 'Давно слежу за вашим продуктом.');
  assert.equal(inbox.items[0].unread, 1);

  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, stranger)).status, 404);
  assert.equal((await call('POST', `/applications/${id}/messages`, { body: '  ' }, seeker)).status, 400);
  await call('POST', `/applications/${id}/messages`, { body: 'Здравствуйте! <script>' }, seeker);
  await call('POST', `/applications/${id}/messages`, { body: 'Ещё вопрос' }, seeker);
  await app.notices.idle();
  // Два сообщения подряд дают одно письмо
  assert.equal(notices.filter((n) => n.to === 'hr@mail.kz').length, 1);
  assert.equal((await call('GET', '/me/vacancies', undefined, employer)).body.items[0].unread, 3);

  const thread = (await call('GET', `/applications/${id}/thread`, undefined, employer)).body;
  assert.equal(thread.role, 'employer');
  assert.equal(thread.status, 'viewed');
  assert.equal(thread.messages.length, 3);
  assert.equal(thread.messages[0].body, 'Давно слежу за вашим продуктом.');
  assert.equal(thread.messages[0].mine, false);
  assert.equal((await call('GET', '/me/vacancies', undefined, employer)).body.items[0].unread, 0);

  const templates = (await call('GET', '/me/templates', undefined, employer)).body.items;
  assert.equal(templates.length, 4);
  const reject = templates.find((t: { kind: string }) => t.kind === 'reject');
  assert.equal((await call('DELETE', `/me/templates/${reject.id}`, undefined, employer)).status, 204);
  assert.equal((await call('GET', '/me/templates', undefined, employer)).body.items.length, 3);
  assert.equal((await call('POST', '/me/templates', { kind: 'reject', title: '', body: 'x' }, employer)).status, 400);
  const mine = (await call('POST', '/me/templates', { kind: 'reject', title: 'Коротко', body: 'Спасибо, {имя}, но нет.' }, employer)).body;
  assert.equal((await call('PUT', `/me/templates/${mine.id}`, { ...mine, body: 'Спасибо, но нет.' }, stranger)).status, 404);

  const rejected = await call('PATCH', `/applications/${id}`, { status: 'rejected', message: 'Спасибо, Дана, но нет.' }, employer);
  assert.equal(rejected.body.status, 'rejected');
  await app.notices.idle();
  const letter = notices.at(-1)!;
  assert.equal(letter.to, 'dana@mail.kz');
  assert.match(letter.text, /Спасибо, Дана, но нет\./);
  assert.match(letter.text, new RegExp(`/chat/${id}`));

  const own = (await call('GET', '/me/applications', undefined, seeker)).body.items[0];
  assert.equal(own.status, 'rejected');
  assert.equal(own.unread, 1);
  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, seeker)).body.messages.length, 4);
  assert.equal((await call('GET', '/me/applications', undefined, seeker)).body.items[0].unread, 0);
});

test('избранное и сохранённый поиск', async () => {
  ip++;
  const seeker = (await signup('fav@mail.kz')).body.token;
  const employer = (await signup('fav-boss@mail.kz')).body.token;
  const { items } = (await call('GET', '/vacancies?limit=1')).body;
  assert.equal((await call('PUT', `/me/favorites/${items[0].id}`, undefined, seeker)).status, 204);
  assert.equal((await call('PUT', `/me/favorites/${items[0].id}`, undefined, seeker)).status, 204);
  assert.equal((await call('PUT', '/me/favorites/00000000-0000-4000-8000-000000000000', undefined, seeker)).status, 404);
  assert.equal((await call('GET', `/vacancies/${items[0].id}`, undefined, seeker)).body.saved, true);
  assert.equal((await call('GET', '/me/favorites', undefined, seeker)).body.items.length, 1);
  await call('DELETE', `/me/favorites/${items[0].id}`, undefined, seeker);
  assert.equal((await call('GET', '/me/favorites', undefined, seeker)).body.items.length, 0);

  assert.equal((await call('POST', '/me/searches', {}, seeker)).body.code, 'empty_search');
  const search = { q: 'qa', stack: ['QA'], min: 300, remote: false };
  const a = (await call('POST', '/me/searches', search, seeker)).body;
  const b = (await call('POST', '/me/searches', search, seeker)).body;
  assert.equal(a.id, b.id);
  await call('POST', '/me/searches', { q: '', stack: ['Go'], min: 0, remote: false }, seeker);

  const before = notices.length;
  await call('POST', '/vacancies', VACANCY, employer);
  await call('POST', '/vacancies', { ...VACANCY, title: 'Дизайнер', stack: ['Figma'] }, employer);
  await app.notices.idle();
  const sent = notices.slice(before).filter((n) => n.to === 'fav@mail.kz');
  assert.equal(sent.length, 1);
  assert.match(sent[0]!.subject, /QA-инженер/);
  const saved = (await call('GET', '/me/searches', undefined, seeker)).body.items;
  assert.deepEqual(saved.map((s: { fresh: number }) => s.fresh).sort(), [0, 1]);
  await call('DELETE', `/me/searches/${a.id}`, undefined, seeker);
  assert.equal((await call('GET', '/me/searches', undefined, seeker)).body.items.length, 1);
});

test('открытое резюме, каталог и приглашение', async () => {
  ip++;
  const seeker = (await signup('open@mail.kz')).body.token;
  const employer = (await signup('scout@mail.kz')).body.token;
  assert.equal((await call('PUT', '/me/resume/visibility', { open: true }, seeker)).body.code, 'resume_incomplete');
  const langs = [{ name: 'Английский', level: 'B2' }, { name: 'Казахский', level: 'native' }];
  assert.equal((await call('PUT', '/me/resume', { ...RESUME, languages: [{ name: 'Английский', level: 'A3' }] }, seeker)).status, 400);
  await call('PUT', '/me/resume', { ...RESUME, name: 'Ерлан', skills: ['Go', 'Docker'], languages: langs }, seeker);
  // Приложение присылает резюме без языков: сохранённые остаются
  await call('PUT', '/me/resume', { ...RESUME, name: 'Ерлан', skills: ['Go', 'Docker'] }, seeker);
  assert.deepEqual((await call('GET', '/me/resume', undefined, seeker)).body.resume.languages, langs);
  const { shareId } = (await call('PUT', '/me/resume/visibility', { open: true }, seeker)).body;
  assert.ok(shareId);

  assert.equal((await call('GET', '/candidates')).status, 401);
  const found = (await call('GET', '/candidates?stack=Go', undefined, employer)).body.items;
  assert.deepEqual(found.map((c: { name: string }) => c.name), ['Ерлан']);
  assert.equal(found[0].contact, undefined);
  assert.equal((await call('GET', '/candidates?q=ерлан', undefined, employer)).body.items.length, 1);
  assert.equal((await call('GET', `/candidates?lang=${encodeURIComponent('английский')}`, undefined, employer)).body.items.length, 1);
  assert.equal((await call('GET', `/candidates?lang=${encodeURIComponent('Немецкий')}`, undefined, employer)).body.items.length, 0);
  assert.equal((await call('GET', '/candidates', undefined, seeker)).body.items.length, 0);

  const { id: vacancy } = (await call('POST', '/vacancies', { ...VACANCY, stack: ['Go'] }, employer)).body;
  const cv = (await call('GET', `/cv/${shareId}`, undefined, employer)).body;
  assert.equal(cv.resume.contact, 'a@b.kz');
  assert.equal(cv.vacancies[0].id, vacancy);
  assert.equal(cv.vacancies[0].application, null);

  const invited = await call('POST', `/cv/${shareId}/invite`, { vacancy, message: 'Ерлан, приходите!' }, employer);
  assert.equal(invited.status, 201);
  assert.equal((await call('POST', `/cv/${shareId}/invite`, { vacancy }, employer)).body.code, 'already');
  await app.notices.idle();
  assert.match(notices.at(-1)!.subject, /приглашает/);
  const mine = (await call('GET', '/me/applications', undefined, seeker)).body.items[0];
  assert.equal(mine.status, 'interview');
  assert.equal(mine.invited, true);
  assert.equal(mine.unread, 1);

  await call('PUT', '/me/resume/visibility', { open: false }, seeker);
  assert.equal((await call('GET', `/cv/${shareId}`, undefined, employer)).status, 404);
  assert.equal((await call('GET', `/cv/${shareId}`, undefined, seeker)).body.mine, true);
  assert.equal((await call('GET', '/candidates', undefined, employer)).body.items.length, 0);
});

test('аватарка и сертификаты', async () => {
  ip++;
  const seeker = (await signup('files@mail.kz')).body.token;
  const other = (await signup('files2@mail.kz')).body.token;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]);
  const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(1024 * 1024, 32)]);

  assert.equal((await call('PUT', '/me/avatar', png, undefined, 'image/png')).status, 401);
  assert.equal((await call('PUT', '/me/avatar', Buffer.from('<svg/>'), seeker, 'image/png')).body.code, 'bad_type');
  assert.equal((await call('PUT', '/me/avatar', pdf, seeker, 'image/png')).status, 413);
  const { avatar } = (await call('PUT', '/me/avatar', png, seeker, 'image/png')).body;
  assert.match(avatar, /^\/api\/files\//);
  assert.equal((await call('GET', '/auth/me', undefined, seeker)).body.user.avatar, avatar);
  const file = await call('GET', avatar.slice(4));
  assert.equal(file.res.headers['content-type'], 'image/png');
  assert.match(String(file.res.headers['cache-control']), /immutable/);
  // Новая аватарка заменяет старую
  const second = (await call('PUT', '/me/avatar', png, seeker, 'image/png')).body.avatar;
  assert.equal((await call('GET', avatar.slice(4))).status, 404);
  assert.equal((await call('DELETE', '/me/avatar', undefined, seeker)).status, 204);
  assert.equal((await call('GET', second.slice(4))).status, 404);
  assert.equal((await call('GET', '/auth/me', undefined, seeker)).body.user.avatar, null);

  const cert = (await call('POST', '/me/certificates/files', pdf, seeker, 'application/pdf')).body;
  assert.equal(cert.mime, 'application/pdf');
  const certificates = [{ id: 'c1', title: 'AWS Cloud Practitioner', issuer: 'Amazon', year: '2025', file: cert.id }];
  assert.equal((await call('PUT', '/me/resume', { ...RESUME, certificates }, other)).body.code, 'invalid');
  assert.equal((await call('PUT', '/me/resume', { ...RESUME, certificates: [{ ...certificates[0], year: '25' }] }, seeker)).status, 400);
  assert.equal((await call('PUT', '/me/resume', { ...RESUME, certificates }, seeker)).status, 200);
  await call('PUT', '/me/resume', RESUME, seeker);
  assert.deepEqual((await call('GET', '/me/resume', undefined, seeker)).body.resume.certificates, certificates);
  assert.equal((await call('GET', `/files/${cert.id}`)).res.headers['content-type'], 'application/pdf');
});

test('восстановление пароля', async () => {
  ip++;
  const old = (await signup('lost@mail.kz')).body.token;
  const before = letters.length;
  // Для чужой почты ответ такой же, но письма нет
  const ghost = await call('POST', '/auth/forgot', { email: 'ghost@mail.kz' });
  assert.equal(ghost.status, 202);
  assert.equal(letters.length, before);
  assert.equal((await call('POST', '/auth/reset', { ticket: ghost.body.ticket, code: '123456', password: 'new-pass-123' })).status, 410);

  const { ticket } = (await call('POST', '/auth/forgot', { email: 'Lost@mail.kz' })).body;
  assert.equal((await call('POST', '/auth/forgot', { email: 'lost@mail.kz' })).body.code, 'too_soon');
  const code = letters.at(-1)!.code;
  assert.equal((await call('POST', '/auth/reset', { ticket, code, password: 'short' })).status, 400);
  const done = await call('POST', '/auth/reset', { ticket, code, password: 'new-pass-123' });
  assert.equal(done.status, 200);
  assert.equal(done.body.user.email, 'lost@mail.kz');
  // Старая сессия закрыта, старый пароль не подходит, код второй раз не работает
  assert.equal((await call('GET', '/auth/me', undefined, old)).body.user, null);
  assert.equal((await call('POST', '/auth/login', { email: 'lost@mail.kz', password: 'secret-123' })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'lost@mail.kz', password: 'new-pass-123' })).status, 200);
  assert.equal((await call('POST', '/auth/reset', { ticket, code, password: 'new-pass-456' })).status, 410);
});

test('профиль компании и логотип', async () => {
  ip++;
  const boss = (await signup('brand@mail.kz')).body.token;
  const stranger = await login(DEMO_EMPLOYER);
  const { id: vacancy } = (await call('POST', '/vacancies', { ...VACANCY, company: 'Бренд' }, boss)).body;
  const [company] = (await call('GET', '/me/companies', undefined, boss)).body.items;
  assert.equal(company.name, 'Бренд');
  assert.equal(company.open, 1);

  const profile = { field: 'Финтех', city: 'Астана', people: '40', founded: '2020', about: 'Делаем платежи.' };
  assert.equal((await call('PUT', `/me/companies/${company.id}`, profile, stranger)).status, 404);
  assert.ok((await call('PUT', `/me/companies/${company.id}`, { ...profile, founded: '20' }, boss)).body.fields.founded);
  assert.equal((await call('PUT', `/me/companies/${company.id}`, profile, boss)).status, 200);
  assert.equal((await call('GET', `/companies/${company.id}`)).body.about, 'Делаем платежи.');

  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100, 1)]);
  assert.equal((await call('PUT', `/me/companies/${company.id}/logo`, png, stranger, 'image/png')).status, 404);
  const { logo } = (await call('PUT', `/me/companies/${company.id}/logo`, png, boss, 'image/png')).body;
  assert.equal((await call('GET', `/vacancies/${vacancy}`)).body.company.logo, logo);
  assert.equal((await call('DELETE', `/me/companies/${company.id}/logo`, undefined, boss)).status, 204);
  assert.equal((await call('GET', `/companies/${company.id}`)).body.logo, null);
});

test('настройки писем и отписка', async () => {
  ip++;
  const seeker = (await signup('quiet@mail.kz')).body.token;
  const employer = (await signup('loud@mail.kz')).body.token;
  assert.deepEqual((await call('GET', '/me/notifications', undefined, seeker)).body, { status: true, messages: true, searches: true });
  await call('PUT', '/me/resume', RESUME, seeker);
  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, employer)).body;
  const { id } = (await call('POST', `/vacancies/${vacancy}/apply`, undefined, seeker)).body;

  await call('PATCH', `/applications/${id}`, { status: 'interview', message: 'Приходите' }, employer);
  await app.notices.idle();
  const letter = notices.at(-1)!;
  assert.equal(letter.to, 'quiet@mail.kz');
  assert.match(letter.unsubscribe!, /\/api\/unsubscribe\?t=[0-9a-f-]+&k=status$/);
  assert.match(letter.text, /\/unsubscribe\?t=/);

  // Отписка по ссылке из письма, без входа
  const query = letter.unsubscribe!.split('?')[1];
  assert.equal((await call('POST', `/unsubscribe?${query}`)).status, 200);
  assert.equal((await call('POST', '/unsubscribe?t=00000000-0000-4000-8000-000000000000&k=all')).status, 404);
  assert.deepEqual((await call('GET', '/me/notifications', undefined, seeker)).body, { status: false, messages: true, searches: true });
  const count = notices.length;
  await call('PATCH', `/applications/${id}`, { status: 'rejected', message: 'Увы' }, employer);
  await app.notices.idle();
  assert.equal(notices.length, count);

  await call('PUT', '/me/notifications', { status: true, messages: false, searches: false }, seeker);
  await call('POST', `/applications/${id}/messages`, { body: 'Ещё одно' }, employer);
  await app.notices.idle();
  assert.equal(notices.length, count);
  assert.equal((await call('PUT', '/me/notifications', { status: 'yes' }, seeker)).status, 400);
});

test('время интервью и календарь', async () => {
  ip++;
  const seeker = (await signup('slot@mail.kz')).body.token;
  const employer = (await signup('slot-boss@mail.kz')).body.token;
  await call('PUT', '/me/resume', { ...RESUME, name: 'Мадина' }, seeker);
  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, employer)).body;
  const { id } = (await call('POST', `/vacancies/${vacancy}/apply`, undefined, seeker)).body;
  const day = (d: number, h: number) => new Date(Date.now() + d * 86_400_000 + h * 3_600_000).toISOString();

  const slots = { slots: [{ startsAt: day(2, 0) }, { startsAt: day(1, 0) }], minutes: 30, place: 'Google Meet' };
  assert.equal((await call('POST', `/applications/${id}/slots`, slots, seeker)).status, 404);
  assert.equal((await call('POST', `/applications/${id}/slots`, { slots: [{ startsAt: day(-1, 0) }] }, employer)).status, 400);
  assert.equal((await call('POST', `/applications/${id}/slots`, { slots: [] }, employer)).status, 400);
  const proposed = (await call('POST', `/applications/${id}/slots`, slots, employer)).body.slots;
  assert.equal(proposed.length, 2);
  assert.ok(proposed[0].startsAt < proposed[1].startsAt);
  await app.notices.idle();
  assert.match(notices.at(-1)!.subject, /предлагает время интервью/);

  const thread = (await call('GET', `/applications/${id}/thread`, undefined, seeker)).body;
  assert.equal(thread.status, 'interview');
  assert.equal(thread.slots.length, 2);
  assert.match(thread.messages.at(-1).body, /Предлагаю время интервью/);

  assert.equal((await call('GET', `/applications/${id}/interview.ics`, undefined, seeker)).status, 404);
  assert.equal((await call('POST', `/applications/${id}/slots/${proposed[1].id}/choose`, undefined, employer)).status, 404);
  const chosen = (await call('POST', `/applications/${id}/slots/${proposed[1].id}/choose`, undefined, seeker)).body.slots;
  assert.deepEqual(chosen.map((x: { chosen: boolean }) => x.chosen), [false, true]);
  await app.notices.idle();
  const both = notices.slice(-2).map((n) => n.to).sort();
  assert.deepEqual(both, ['slot-boss@mail.kz', 'slot@mail.kz']);

  const ics = await call('GET', `/applications/${id}/interview.ics`, undefined, employer);
  assert.match(String(ics.res.headers['content-type']), /text\/calendar/);
  assert.match(ics.res.body, /BEGIN:VEVENT/);
  assert.match(ics.res.body, /LOCATION:Google Meet/);
  assert.match(ics.res.body, /Мадина/);
});

test('жалобы, модерация и блокировка', async () => {
  ip++;
  const boss = (await signup('bad-boss@mail.kz')).body.token;
  const seeker = (await signup('reporter@mail.kz')).body.token;
  const mod = (await signup('mod@mail.kz')).body;
  assert.equal(mod.user.admin, true);
  assert.equal((await call('GET', '/admin/reports', undefined, seeker)).status, 403);

  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, boss)).body;
  assert.equal((await call('POST', '/reports', { kind: 'vacancy', target: vacancy, reason: 'fraud' }, boss)).status, 400);
  assert.equal((await call('POST', '/reports', { kind: 'vacancy', target: vacancy, reason: 'fraud', comment: 'Просят деньги' }, seeker)).status, 201);
  assert.equal((await call('POST', '/reports', { kind: 'vacancy', target: vacancy, reason: 'spam' }, seeker)).status, 200);
  assert.equal((await call('POST', '/reports', { kind: 'vacancy', target: vacancy, reason: 'nope' }, seeker)).status, 400);

  // Резюме жалуются по ссылке
  await call('PUT', '/me/resume', { ...RESUME, name: 'Спамер' }, boss);
  const { shareId } = (await call('PUT', '/me/resume/visibility', { open: true }, boss)).body;
  assert.equal((await call('POST', '/reports', { kind: 'resume', target: shareId, reason: 'spam' }, seeker)).status, 201);

  const list = (await call('GET', '/admin/reports', undefined, mod.token)).body;
  const item = list.items.find((i: { target: string }) => i.target === vacancy);
  assert.equal(item.count, 1);
  assert.deepEqual(item.comments, ['Просят деньги']);
  assert.equal(item.link, `/vacancies/${vacancy}`);
  assert.ok(list.stats.reports >= 2);

  // Снятие вакансии
  await call('POST', '/admin/reports/resolve', { kind: 'vacancy', target: vacancy, action: 'hide' }, mod.token);
  const page = (await call('GET', `/vacancies/${vacancy}`)).body;
  assert.equal(page.closed, true);
  assert.match(page.blocked, /модератором/);

  // Скрытое резюме владелец снова не откроет
  const resume = list.items.find((i: { link: string }) => i.link === `/cv/${shareId}`);
  await call('POST', '/admin/reports/resolve', { kind: 'resume', target: resume.target, action: 'hide' }, mod.token);
  assert.equal((await call('PUT', '/me/resume/visibility', { open: true }, boss)).status, 403);

  // Блокировка выкидывает из аккаунта и закрывает вакансии
  const { id: second } = (await call('POST', '/vacancies', VACANCY, boss)).body;
  assert.equal((await call('POST', `/admin/users/${resume.owner}/ban`, undefined, mod.token)).status, 200);
  assert.equal((await call('GET', '/auth/me', undefined, boss)).body.user, null);
  assert.equal((await call('GET', `/vacancies/${second}`)).body.closed, true);
  assert.equal((await call('POST', '/auth/login', { email: 'bad-boss@mail.kz', password: 'secret-123' })).status, 403);
  assert.equal((await call('POST', `/admin/users/${mod.user.id}/ban`, undefined, mod.token)).status, 400);
  assert.equal((await call('GET', '/admin/reports', undefined, mod.token)).body.items.filter((i: { owner: string }) => i.owner === resume.owner).length, 0);
});

test('отзывы о компании только после интервью', async () => {
  ip++;
  const boss = (await signup('review-boss@mail.kz')).body.token;
  const seeker = (await signup('reviewer@mail.kz')).body.token;
  await call('PUT', '/me/resume', { ...RESUME, name: 'Ерлан' }, seeker);
  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, boss)).body;
  const company = (await call('GET', `/vacancies/${vacancy}`)).body.company.id;
  const { id: application } = (await call('POST', `/vacancies/${vacancy}/apply`, undefined, seeker)).body;

  const good = { rating: 4, pros: 'Быстро ответили', cons: '' };
  assert.equal((await call('GET', `/companies/${company}/reviews`, undefined, seeker)).body.canReview, false);
  assert.equal((await call('PUT', `/companies/${company}/reviews`, good, seeker)).status, 403);

  // Отказ после интервью право не отнимает
  await call('PATCH', `/applications/${application}`, { status: 'interview' }, boss);
  await call('PATCH', `/applications/${application}`, { status: 'rejected' }, boss);
  assert.equal((await call('GET', `/companies/${company}/reviews`, undefined, seeker)).body.canReview, true);
  assert.equal((await call('PUT', `/companies/${company}/reviews`, { rating: 0, pros: '' }, seeker)).status, 400);
  assert.equal((await call('PUT', `/companies/${company}/reviews`, { rating: 5, pros: '', cons: '' }, seeker)).status, 400);
  assert.equal((await call('PUT', `/companies/${company}/reviews`, good, seeker)).status, 200);
  assert.equal((await call('PUT', `/companies/${company}/reviews`, { ...good, rating: 3 }, seeker)).status, 200);

  const list = (await call('GET', `/companies/${company}/reviews`)).body;
  assert.equal(list.count, 1);
  assert.equal(list.rating, 3);
  assert.equal(list.items[0].author_id, undefined);
  const review = list.items[0].id;

  // Ответ пишет только владелец компании
  assert.equal((await call('PUT', `/reviews/${review}/reply`, { body: 'Спасибо' }, seeker)).status, 404);
  assert.equal((await call('PUT', `/reviews/${review}/reply`, { body: 'Спасибо' }, boss)).status, 200);
  assert.equal((await call('GET', `/companies/${company}/reviews`, undefined, boss)).body.items[0].reply, 'Спасибо');

  // Компания жалуется, модератор скрывает
  const mod = (await call('POST', '/auth/login', { email: 'mod@mail.kz', password: 'secret-123' })).body.token;
  assert.equal((await call('POST', '/reports', { kind: 'review', target: review, reason: 'offensive' }, boss)).status, 201);
  const reported = (await call('GET', '/admin/reports', undefined, mod)).body.items.find((i: { target: string }) => i.target === review);
  assert.equal(reported.link, `/companies/${company}#reviews`);
  await call('POST', '/admin/reports/resolve', { kind: 'review', target: review, action: 'hide' }, mod);
  assert.equal((await call('GET', `/companies/${company}/reviews`)).body.count, 0);
  assert.equal((await call('PUT', `/companies/${company}/reviews`, good, seeker)).status, 403);
});

test('уведомления в Telegram', async () => {
  ip++;
  const seeker = (await signup('tg@mail.kz')).body.token;
  const employer = (await signup('tg-boss@mail.kz')).body.token;
  assert.deepEqual((await call('GET', '/me/telegram', undefined, seeker)).body, { enabled: true, linked: false, username: null, public: false });
  const { url } = (await call('POST', '/me/telegram/link', undefined, seeker)).body;
  const token = url.match(/^https:\/\/t\.me\/mogg_test_bot\?start=([0-9a-f-]{36})$/)[1];

  // Чужой или старый код не привязывает
  await app.telegram.handle({ update_id: 1, message: { chat: { id: 555, type: 'private' }, text: '/start 00000000-0000-4000-8000-000000000000' } });
  assert.match(tg.at(-1)!.text, /устарела/);
  await app.telegram.handle({ update_id: 2, message: { chat: { id: 555, type: 'private' }, text: `/start ${token}` } });
  assert.match(tg.at(-1)!.text, /tg@mail\.kz/);
  assert.equal((await call('GET', '/me/telegram', undefined, seeker)).body.linked, true);
  // Код одноразовый
  await app.telegram.handle({ update_id: 3, message: { chat: { id: 777, type: 'private' }, text: `/start ${token}` } });
  assert.match(tg.at(-1)!.text, /устарела/);

  // Статус отклика приходит и письмом, и в чат
  await call('PUT', '/me/resume', { ...RESUME, name: 'Телеграм' }, seeker);
  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, employer)).body;
  const { id } = (await call('POST', `/vacancies/${vacancy}/apply`, undefined, seeker)).body;
  const before = tg.length;
  await call('PATCH', `/applications/${id}`, { status: 'interview', message: 'Ждём <завтра>' }, employer);
  await app.notices.idle();
  const sent = tg.slice(before);
  assert.equal(sent.length, 1);
  assert.equal(String(sent[0]!.chat), '555');
  assert.match(sent[0]!.text, /<b>Вас зовут на интервью<\/b>/);
  assert.match(sent[0]!.text, /Ждём &lt;завтра&gt;/);

  // Отключённая настройка выключает и Telegram
  await call('PUT', '/me/notifications', { status: false, messages: true, searches: true }, seeker);
  await call('PATCH', `/applications/${id}`, { status: 'rejected' }, employer);
  await app.notices.idle();
  assert.equal(tg.length, before + 1);

  // Заблокировал бота — привязка снимается, письма продолжают ходить
  tgBlocked = true;
  await call('PUT', '/me/notifications', { status: true, messages: true, searches: true }, seeker);
  await call('PATCH', `/applications/${id}`, { status: 'interview', message: 'Передумали' }, employer);
  await app.notices.idle();
  tgBlocked = false;
  assert.equal((await call('GET', '/me/telegram', undefined, seeker)).body.linked, false);

  // /stop и отвязка с сайта
  const again = (await call('POST', '/me/telegram/link', undefined, seeker)).body.url.split('=')[1];
  await app.telegram.handle({ update_id: 4, message: { chat: { id: 555, type: 'private' }, text: `/start ${again}` } });
  await app.telegram.handle({ update_id: 5, message: { chat: { id: 555, type: 'private' }, text: '/stop' } });
  assert.equal((await call('GET', '/me/telegram', undefined, seeker)).body.linked, false);
  assert.equal((await call('DELETE', '/me/telegram', undefined, seeker)).status, 204);
});

test('тесты по языкам: баллы, нарушения, пересдача', async () => {
  ip++;
  const seeker = (await signup('quiz@mail.kz')).body.token;
  const { QUIZZES, MAX_VIOLATIONS } = await import('../src/quiz/bank.ts');
  const bank = new Map(QUIZZES.flatMap((x) => Object.values(x.levels).flat()).map((x) => [x.id, x.answer]));

  const list = (await call('GET', '/quizzes', undefined, seeker)).body;
  assert.deepEqual(list.items.map((i: { id: string }) => i.id), ['javascript', 'python', 'java']);
  assert.equal((await call('POST', '/quizzes/cobol/junior/start', undefined, seeker)).status, 404);
  assert.equal((await call('POST', '/quizzes/python/senior/start', undefined, seeker)).status, 400);

  // Сдаёт все ответы верно
  const { id } = (await call('POST', '/quizzes/python/junior/start', undefined, seeker)).body;
  assert.equal((await call('POST', '/quizzes/python/junior/start', undefined, seeker)).body.id, id);
  assert.equal((await call('POST', '/quizzes/java/junior/start', undefined, seeker)).status, 409);
  const attempt = (await call('GET', `/quiz-attempts/${id}`, undefined, seeker)).body;
  assert.equal(attempt.questions.length, 10);
  assert.equal(attempt.questions[0].answer, undefined);
  for (const x of attempt.questions) {
    assert.equal((await call('POST', `/quiz-attempts/${id}/answers`, { question: x.id, choice: bank.get(x.id) }, seeker)).status, 200);
  }
  assert.equal((await call('POST', `/quiz-attempts/${id}/answers`, { question: 'js-j1', choice: 0 }, seeker)).status, 400);
  assert.deepEqual((await call('POST', `/quiz-attempts/${id}/finish`, undefined, seeker)).body, { status: 'passed', score: 100 });
  assert.equal((await call('POST', `/quiz-attempts/${id}/answers`, { question: attempt.questions[0].id, choice: 0 }, seeker)).status, 409);
  assert.equal((await call('POST', '/quizzes/python/junior/start', undefined, seeker)).status, 409);
  assert.deepEqual((await call('GET', '/me/resume', undefined, seeker)).body.verified, [{ quiz: 'python', level: 'junior', score: 100 }]);

  // Второе нарушение заканчивает попытку, пересдача через 3 дня
  const second = (await call('POST', '/quizzes/java/middle/start', undefined, seeker)).body.id;
  assert.equal((await call('POST', `/quiz-attempts/${second}/violation`, { kind: 'hidden' }, seeker)).body.status, 'active');
  for (let n = 1; n < MAX_VIOLATIONS; n++) await call('POST', `/quiz-attempts/${second}/violation`, { kind: 'fullscreen' }, seeker);
  const result = (await call('GET', `/quiz-attempts/${second}`, undefined, seeker)).body;
  assert.equal(result.status, 'violated');
  assert.equal(result.questions, undefined);
  assert.ok(result.retryAt > Date.now() + 2.9 * 86_400_000);
  assert.equal((await call('POST', '/quizzes/java/middle/start', undefined, seeker)).status, 429);
  await sql`update quiz_attempts set finished_at = now() - interval '4 days' where id = ${second}`;
  const third = (await call('POST', '/quizzes/java/middle/start', undefined, seeker)).body.id;
  assert.ok(third);

  // Время вышло: попытка закрывается сама с тем, что успели ответить
  await sql`update quiz_attempts set deadline = now() - interval '1 minute' where id = ${third}`;
  const late = (await call('GET', `/quiz-attempts/${third}`, undefined, seeker)).body;
  assert.equal(late.status, 'failed');
  assert.equal(late.score, 0);
  const row = (await call('GET', '/quizzes', undefined, seeker)).body.items.find((i: { id: string }) => i.id === 'java').levels[1];
  assert.ok(row.retryAt);
  assert.equal(row.last.status, 'failed');
});

test('подтверждённый Telegram в резюме и переписке', async () => {
  ip++;
  const seeker = (await signup('tg-public@mail.kz')).body.token;
  const employer = (await signup('tg-public-boss@mail.kz')).body.token;
  const token = (await call('POST', '/me/telegram/link', undefined, seeker)).body.url.split('=')[1];
  await app.telegram.handle({ update_id: 10, message: { chat: { id: 9001, type: 'private' }, from: { id: 9001, username: 'aigerim_dev' }, text: `/start ${token}` } });
  assert.match(tg.at(-1)!.text, /@aigerim_dev подтверждён/);
  assert.deepEqual((await call('GET', '/me/telegram', undefined, seeker)).body, { enabled: true, linked: true, username: 'aigerim_dev', public: false });

  await call('PUT', '/me/resume', { ...RESUME, name: 'Айгерим' }, seeker);
  const { id: vacancy } = (await call('POST', '/vacancies', VACANCY, employer)).body;
  const { id } = (await call('POST', `/vacancies/${vacancy}/apply`, undefined, seeker)).body;
  // Пока не включён показ, работодатель Telegram не видит
  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, employer)).body.telegram, null);
  assert.equal((await call('PUT', '/me/telegram/visibility', { open: true }, seeker)).status, 200);
  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, employer)).body.telegram, 'aigerim_dev');
  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, seeker)).body.telegram, null);
  const applicants = (await call('GET', `/me/vacancies/${vacancy}/applications`, undefined, employer)).body;
  assert.equal((applicants.items ?? applicants)[0].telegram, 'aigerim_dev');

  // Сменил имя в Telegram — обновилось по первому сообщению
  await app.telegram.handle({ update_id: 11, message: { chat: { id: 9001, type: 'private' }, from: { id: 9001, username: 'aigerim_new' }, text: 'привет' } });
  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, employer)).body.telegram, 'aigerim_new');
  // Отвязал — пропал отовсюду
  await call('DELETE', '/me/telegram', undefined, seeker);
  assert.equal((await call('GET', `/applications/${id}/thread`, undefined, employer)).body.telegram, null);
});
