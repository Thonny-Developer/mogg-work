import { z } from 'zod';

export const STACKS = [
  'React', 'TypeScript', 'Node.js', 'Python', 'Go', 'Java', 'Kotlin', 'Swift', 'React Native',
  'Flutter', 'Vue', 'PostgreSQL', 'Docker', 'Kubernetes', 'SQL', 'Figma', 'QA', '1С',
] as const;

const text = (max: number) => z.string('Нужен текст').trim().max(max, `Не длиннее ${max} символов`);
const required = (min: number, max: number, message: string) => text(max).min(min, message);

export const Uuid = z.uuid('Неверный адрес');
export const LANGUAGE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'native'] as const;
export const Stack = z.array(z.enum(STACKS, 'Неизвестная технология')).max(STACKS.length).transform((s) => [...new Set(s)]);

export const Credentials = z.object({
  email: z.string('Укажите почту').trim().toLowerCase().max(254, 'Слишком длинный адрес').pipe(z.email('Проверьте адрес почты')),
  password: z.string('Укажите пароль').min(8, 'Не короче 8 символов').max(200, 'Не длиннее 200 символов'),
});

export const Registration = Credentials.extend({
  accept: z.literal(true, 'Чтобы создать аккаунт, примите документы'),
});
export const Ticket = z.object({ ticket: z.uuid('Начните регистрацию заново') });
export const Forgot = Credentials.pick({ email: true });
export const PasswordReset = z.object({
  ticket: z.uuid('Запросите код заново'),
  code: z.string('Введите код').transform((s) => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/, 'В коде шесть цифр')),
  password: Credentials.shape.password,
});
export const Verification = Ticket.extend({
  code: z.string('Введите код').transform((s) => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/, 'В коде шесть цифр')),
});

export const Resume = z.object({
  name: text(120), position: text(120), city: text(80), contact: text(160), about: text(2000), education: text(1000),
  salary: text(5).regex(/^\d*$/, 'Только цифры'),
  skills: Stack,
  experience: z
    .array(z.object({ id: text(40), role: text(120), company: text(120), period: text(60), details: text(2000) }))
    .max(30, 'Не больше 30 мест работы'),
  // Приложение этих полей не знает и не присылает: тогда сервер оставляет сохранённые
  languages: z
    .array(z.object({ name: required(1, 40, 'Укажите язык'), level: z.enum(LANGUAGE_LEVELS, 'Выберите уровень') }))
    .max(10, 'Не больше 10 языков')
    .optional(),
  certificates: z
    .array(z.object({
      id: text(40), title: required(1, 120, 'Укажите название сертификата'), issuer: text(120),
      year: text(4).regex(/^(\d{4})?$/, 'Год четырьмя цифрами'), file: Uuid.nullable(),
    }))
    .max(20, 'Не больше 20 сертификатов')
    .optional(),
});
export type Resume = z.output<typeof Resume>;

const salary = z.coerce.number('Укажите сумму').int('Укажите целое число').min(85, 'Не меньше 85 тыс.').max(99999, 'Слишком большая сумма');

export const NewVacancy = z
  .object({
    company: required(2, 80, 'Укажите название компании'),
    title: required(3, 120, 'Укажите должность, хотя бы три буквы'),
    from: salary, to: salary,
    city: required(2, 80, 'Укажите город'),
    format: z.enum(['remote', 'hybrid', 'office'], 'Выберите формат'),
    level: z.enum(['junior', 'middle', 'senior', 'lead'], 'Выберите уровень'),
    stack: z.array(z.enum(STACKS, 'Неизвестная технология')).min(1, 'Выберите хотя бы одну технологию').max(STACKS.length),
    about: required(20, 2000, 'Опишите работу подробнее, от 20 символов'),
    tasks: z.array(text(300).min(1)).max(20, 'Не больше 20 пунктов').default([]),
    needs: z.array(text(300).min(1)).max(20, 'Не больше 20 пунктов').default([]),
  })
  .refine((v) => v.to >= v.from, { path: ['to'], message: 'Меньше, чем «от»' });

export const VacancyQuery = z.object({
  q: text(100).default(''),
  stack: z.string().default('').transform((s) => s.split(',').filter(Boolean)).pipe(Stack),
  min: z.coerce.number().int().min(0).max(99999).default(0),
  remote: z.enum(['0', '1']).default('0').transform((v) => v === '1'),
  company: Uuid.optional(),
  limit: z.coerce.number().int().min(1).max(300).default(24),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});


const reply = text(4000);

/** Решение работодателя. Текст необязателен: без него уходит только статус. */
export const StatusChange = z.object({
  status: z.enum(['viewed', 'interview', 'rejected'], 'Неизвестный статус'),
  message: reply.default(''),
});

export const NewMessage = z.object({ body: required(1, 4000, 'Напишите сообщение') });

export const TEMPLATE_KINDS = ['interview', 'reject', 'message'] as const;
export const Template = z.object({
  kind: z.enum(TEMPLATE_KINDS, 'Выберите, для чего шаблон'),
  title: required(1, 80, 'Назовите шаблон'),
  body: required(1, 4000, 'Напишите текст шаблона'),
});

export const SavedSearch = z.object({
  q: text(100).default(''),
  stack: Stack.default([]),
  min: z.coerce.number().int().min(0).max(99999).default(0),
  remote: z.boolean().default(false),
});

export const Visibility = z.object({ open: z.boolean('Нужно да или нет') });

export const CandidateQuery = z.object({
  q: text(100).default(''),
  lang: text(40).default(''),
  stack: z.string().default('').transform((s) => s.split(',').filter(Boolean)).pipe(Stack),
  limit: z.coerce.number().int().min(1).max(200).default(60),
});

export const Invite = z.object({ vacancy: Uuid, message: reply.default('') });

export const Apply = z.object({ letter: text(4000).default('') }).default({ letter: '' });

export const CompanyProfile = z.object({
  field: text(80), city: text(80), about: text(2000),
  people: text(7).regex(/^\d*$/, 'Только цифры'),
  founded: text(4).regex(/^(\d{4})?$/, 'Год четырьмя цифрами'),
});

export const Notifications = z.object({ status: z.boolean(), messages: z.boolean(), searches: z.boolean() });
export const Unsubscribe = z.object({ t: Uuid, k: z.enum(['status', 'messages', 'searches', 'all']) });

export const Slots = z.object({
  slots: z
    .array(z.object({ startsAt: z.iso.datetime({ offset: true, message: 'Выберите дату и время' }) }))
    .min(1, 'Предложите хотя бы одно время')
    .max(5, 'Не больше пяти вариантов'),
  minutes: z.coerce.number().int().min(15, 'Не меньше 15 минут').max(240, 'Не больше 4 часов').default(45),
  place: text(300).default(''),
});

export const REPORT_REASONS = ['fake', 'fraud', 'discrimination', 'offensive', 'spam', 'other'] as const;
export const Report = z.object({
  kind: z.enum(['vacancy', 'resume', 'review'], 'Непонятно, на что жалоба'),
  target: Uuid,
  reason: z.enum(REPORT_REASONS, 'Выберите причину'),
  comment: text(1000).default(''),
});
export const Resolve = z.object({
  kind: z.enum(['vacancy', 'resume', 'review']),
  target: Uuid,
  action: z.enum(['hide', 'dismiss']),
});

export const SalaryQuery = z.object({ stack: z.enum(STACKS).optional().catch(undefined) });

export const Review = z
  .object({
    rating: z.coerce.number('Поставьте оценку').int().min(1, 'Поставьте оценку').max(5),
    pros: text(2000).default(''),
    cons: text(2000).default(''),
  })
  .refine((r) => r.pros || r.cons, { message: 'Напишите, что понравилось или что нет', path: ['pros'] });
export const ReviewReply = z.object({ body: text(2000) });

export const QuizLevel = z.enum(['junior', 'middle'], 'Неизвестный уровень');
export const QuizAnswer = z.object({ question: text(40), choice: z.number().int().min(0).max(9) });
export const QuizViolation = z.object({ kind: z.enum(['fullscreen', 'hidden']) });
