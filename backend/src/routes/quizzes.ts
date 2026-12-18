import type { FastifyInstance } from 'fastify';

import { requireUser } from '../auth.ts';
import type { Sql } from '../db.ts';
import { ApiError, notFound, parse } from '../errors.ts';
import {
  findQuiz, MAX_VIOLATIONS, MINUTES, PASS_PERCENT, QUESTIONS_PER_ATTEMPT, questionById, QUIZZES, RETRY_DAYS,
} from '../quiz/bank.ts';
import { QuizAnswer, QuizLevel, QuizViolation, Uuid } from '../schemas.ts';

const writes = { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } };
/** Запас на задержку сети: ответ, отправленный в последнюю секунду, ещё засчитывается */
const GRACE_SECONDS = 15;

type Attempt = {
  id: string; user_id: string; quiz: string; level: string; questions: string[]; answers: Record<string, number>;
  deadline: Date; finished_at: Date | null; score: number | null; violations: number; status: string;
};

/** Пройденные тесты человека: по каждому языку лучший уровень. Для резюме и списков откликов. */
export const verifiedSql = (sql: Sql, column: string) => sql`
  coalesce((
    select json_agg(json_build_object('quiz', t.quiz, 'level', t.level, 'score', t.score) order by t.quiz)
    from (
      select distinct on (quiz) quiz, level, score from quiz_attempts
      where user_id = ${sql(column)} and status = 'passed'
      order by quiz, (level = 'middle') desc, score desc
    ) t
  ), '[]'::json)`;

const shuffle = <T>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

const scoreOf = (a: Pick<Attempt, 'questions' | 'answers'>) => {
  const right = a.questions.filter((id) => questionById.get(id)?.answer === a.answers[id]).length;
  return Math.round((right / a.questions.length) * 100);
};

export function quizRoutes(app: FastifyInstance, sql: Sql) {
  /** Закрывает попытку: по баллам или как нарушение. Повторный вызов ничего не меняет. */
  async function finish(a: Attempt, violated = false) {
    const score = scoreOf(a);
    const status = violated ? 'violated' : score >= PASS_PERCENT ? 'passed' : 'failed';
    const [row] = await sql<Attempt[]>`
      update quiz_attempts set status = ${status}, score = ${score}, finished_at = now()
      where id = ${a.id} and status = 'active' returning *`;
    return row ?? a;
  }

  /** Время вышло, а человек закрыл вкладку: попытка закрывается при следующем обращении */
  async function load(id: string, userId: string) {
    const [a] = await sql<Attempt[]>`select * from quiz_attempts where id = ${id} and user_id = ${userId}`;
    if (!a) throw notFound('Такой попытки нет');
    if (a.status === 'active' && a.deadline.getTime() + GRACE_SECONDS * 1000 < Date.now()) return finish(a);
    return a;
  }

  async function expireActive(userId: string) {
    const stale = await sql<Attempt[]>`
      select * from quiz_attempts where user_id = ${userId} and status = 'active'
        and deadline < now() - make_interval(secs => ${GRACE_SECONDS})`;
    for (const a of stale) await finish(a);
  }

  const retryAt = (a: { status: string; finished_at: Date | null } | undefined) =>
    a && (a.status === 'failed' || a.status === 'violated') && a.finished_at
      ? Math.max(0, a.finished_at.getTime() + RETRY_DAYS * 86_400_000)
      : 0;

  app.get('/quizzes', async (req) => {
    const user = await requireUser(sql, req);
    await expireActive(user.id);
    const rows = await sql<(Attempt & { passed_score: number | null })[]>`
      select distinct on (quiz, level) *,
        (select max(score) from quiz_attempts p where p.user_id = a.user_id and p.quiz = a.quiz and p.level = a.level and p.status = 'passed')::int as passed_score
      from quiz_attempts a where user_id = ${user.id}
      order by quiz, level, started_at desc`;
    const now = Date.now();
    return {
      rules: { questions: QUESTIONS_PER_ATTEMPT, minutes: MINUTES, pass: PASS_PERCENT, retryDays: RETRY_DAYS, violations: MAX_VIOLATIONS },
      items: QUIZZES.map((quiz) => ({
        id: quiz.id,
        title: quiz.title,
        levels: (['junior', 'middle'] as const).map((level) => {
          const last = rows.find((r) => r.quiz === quiz.id && r.level === level);
          const retry = retryAt(last);
          return {
            level,
            passed: last?.passed_score ?? null,
            active: last?.status === 'active' ? last.id : null,
            last: last && last.status !== 'active' ? { id: last.id, status: last.status, score: last.score } : null,
            retryAt: retry > now ? retry : null,
          };
        }),
      })),
    };
  });

  app.post<{ Params: { quiz: string; level: string } }>('/quizzes/:quiz/:level/start', writes, async (req, reply) => {
    const user = await requireUser(sql, req);
    const quiz = findQuiz(req.params.quiz);
    if (!quiz) throw notFound('Такого теста нет');
    const level = parse(QuizLevel, req.params.level);
    await expireActive(user.id);

    const [active] = await sql<{ id: string; quiz: string; level: string }[]>`
      select id, quiz, level from quiz_attempts where user_id = ${user.id} and status = 'active'`;
    if (active) {
      if (active.quiz === quiz.id && active.level === level) return { id: active.id };
      throw new ApiError(409, 'busy', 'Сначала закончите начатый тест');
    }
    const [last] = await sql<{ status: string; finished_at: Date | null; passed: boolean }[]>`
      select status, finished_at,
        exists (select 1 from quiz_attempts p where p.user_id = ${user.id} and p.quiz = ${quiz.id} and p.level = ${level} and p.status = 'passed') as passed
      from quiz_attempts where user_id = ${user.id} and quiz = ${quiz.id} and level = ${level}
      order by started_at desc limit 1`;
    if (last?.passed) throw new ApiError(409, 'passed', 'Этот тест уже сдан');
    const retry = retryAt(last);
    if (retry > Date.now()) {
      throw new ApiError(429, 'retry_later', `Пересдать можно ${new Date(retry).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`);
    }

    const questions = shuffle(quiz.levels[level]).slice(0, QUESTIONS_PER_ATTEMPT).map((x) => x.id);
    const [created] = await sql`
      insert into quiz_attempts (user_id, quiz, level, questions, deadline)
      values (${user.id}, ${quiz.id}, ${level}, ${questions}, now() + make_interval(mins => ${MINUTES}))
      on conflict do nothing returning id`;
    if (!created) throw new ApiError(409, 'busy', 'Сначала закончите начатый тест');
    return reply.code(201).send({ id: created.id });
  });

  /** Идущая попытка отдаёт вопросы без ответов. Законченная — только итог. */
  app.get<{ Params: { id: string } }>('/quiz-attempts/:id', async (req) => {
    const user = await requireUser(sql, req);
    const a = await load(parse(Uuid, req.params.id), user.id);
    const quiz = findQuiz(a.quiz);
    const base = { id: a.id, quiz: a.quiz, title: quiz?.title ?? a.quiz, level: a.level, status: a.status, violations: a.violations, maxViolations: MAX_VIOLATIONS };
    if (a.status !== 'active') {
      const right = a.questions.filter((id) => questionById.get(id)?.answer === a.answers[id]).length;
      return { ...base, score: a.score, right, total: a.questions.length, pass: PASS_PERCENT, retryAt: retryAt(a) || null };
    }
    return {
      ...base,
      deadline: a.deadline.getTime(),
      now: Date.now(),
      answers: a.answers,
      questions: a.questions.map((id) => {
        const x = questionById.get(id)!;
        return { id, text: x.text, code: x.code ?? null, options: x.options };
      }),
    };
  });

  app.post<{ Params: { id: string } }>('/quiz-attempts/:id/answers', writes, async (req) => {
    const user = await requireUser(sql, req);
    const { question, choice } = parse(QuizAnswer, req.body);
    const a = await load(parse(Uuid, req.params.id), user.id);
    if (a.status !== 'active') throw new ApiError(409, 'finished', 'Тест уже закончен');
    if (!a.questions.includes(question)) throw new ApiError(400, 'bad_question', 'Такого вопроса нет в тесте');
    if (choice >= (questionById.get(question)?.options.length ?? 0)) throw new ApiError(400, 'bad_choice', 'Такого варианта нет');
    await sql`
      update quiz_attempts set answers = answers || ${sql.json({ [question]: choice })}
      where id = ${a.id} and status = 'active'`;
    return { ok: true };
  });

  /** Выход из полноэкранного режима или уход со вкладки. Первое — предупреждение, на втором тест заканчивается. */
  app.post<{ Params: { id: string } }>('/quiz-attempts/:id/violation', writes, async (req) => {
    const user = await requireUser(sql, req);
    parse(QuizViolation, req.body);
    const a = await load(parse(Uuid, req.params.id), user.id);
    if (a.status !== 'active') return { status: a.status, violations: a.violations };
    const [row] = await sql<Attempt[]>`
      update quiz_attempts set violations = violations + 1 where id = ${a.id} and status = 'active' returning *`;
    if (!row) return { status: a.status, violations: a.violations };
    if (row.violations >= MAX_VIOLATIONS) {
      const done = await finish(row, true);
      return { status: done.status, violations: done.violations };
    }
    return { status: row.status, violations: row.violations };
  });

  app.post<{ Params: { id: string } }>('/quiz-attempts/:id/finish', writes, async (req) => {
    const user = await requireUser(sql, req);
    const a = await load(parse(Uuid, req.params.id), user.id);
    const done = a.status === 'active' ? await finish(a) : a;
    return { status: done.status, score: done.score };
  });
}
