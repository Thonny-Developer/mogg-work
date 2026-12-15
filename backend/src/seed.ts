import { hashPassword } from './auth.ts';
import type { Sql } from './db.ts';
import type { Resume } from './schemas.ts';
import { COMPANIES, VACANCIES } from './seedData.ts';

export const DEMO_EMPLOYER = 'employer@moggwork.example';
export const DEMO_SEEKER = 'seeker@moggwork.example';

const RESUME: Resume = {
  name: 'Арман Демо', position: 'Фронтенд-разработчик', city: 'Алматы', salary: '1100', contact: DEMO_SEEKER,
  about: 'Делаю интерфейсы, которыми удобно пользоваться каждый день. Ищу команду, где важен результат.',
  skills: ['React', 'TypeScript', 'Node.js'],
  experience: [{ id: 'e1', role: 'Фронтенд-разработчик', company: 'Студия «Пример»', period: '2023–2026', details: 'Собирал личные кабинеты и внутренние панели.' }],
  education: 'Колледж, программное обеспечение',
};

const APPLICATIONS = [
  { title: 'Бэкенд-разработчик', status: 'interview', daysAgo: 1 },
  { title: 'Фулстек-разработчик', status: 'viewed', daysAgo: 2 },
  { title: 'Фронтенд-разработчик', status: 'sent', daysAgo: 0 },
  { title: 'Младший фронтенд-разработчик', status: 'rejected', daysAgo: 6 },
];

/** Заполняет пустую базу. Если компании уже есть, ничего не делает. */
export async function seed(sql: Sql, password: string): Promise<boolean> {
  if (password.length < 8) throw new Error('Для SEED_DEMO задайте DEMO_PASSWORD не короче 8 символов');
  const hash = await hashPassword(password);
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(727002)`;
    if ((await tx`select 1 from companies limit 1`).length) return false;

    const user = async (email: string) =>
      (await tx<{ id: string }[]>`
        insert into users (email, password_hash) values (${email}, ${hash})
        on conflict (email) do update set email = excluded.email returning id`)[0]!.id;
    const employer = await user(DEMO_EMPLOYER);
    const seeker = await user(DEMO_SEEKER);

    const ids = new Map<string, { id: string; name: string }>();
    for (const { id: key, ...c } of COMPANIES) {
      const [row] = await tx<{ id: string }[]>`insert into companies ${tx({ ...c, owner_id: employer })} returning id`;
      ids.set(key, { id: row!.id, name: c.name });
    }
    for (const [key, title, from, to, city, format, level, stack, daysAgo, about, tasks, needs] of VACANCIES) {
      const company = ids.get(key)!;
      const list = stack.split(',');
      await tx`
        insert into vacancies (company_id, title, salary_from, salary_to, city, format, level, stack, about, tasks, needs, search, posted_at)
        values (${company.id}, ${title}, ${from}, ${to}, ${city}, ${format}, ${level}, ${list}, ${about}, ${tasks.split('|')},
                ${needs.split('|')}, ${[title, company.name, city, ...list].join(' ').toLowerCase()}, now() - ${daysAgo} * interval '1 day')`;
    }
    await tx`insert into resumes (user_id, data) values (${seeker}, ${tx.json(RESUME)})`;
    for (const a of APPLICATIONS) {
      await tx`
        insert into applications (vacancy_id, user_id, resume, status, created_at)
        select id, ${seeker}, ${tx.json(RESUME)}, ${a.status}, now() - ${a.daysAgo} * interval '1 day' from vacancies where title = ${a.title}`;
    }
    return true;
  });
}
