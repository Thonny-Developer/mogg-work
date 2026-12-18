import type { Format, LanguageLevel, Level, Resume, Status } from './types';

export const STACKS = [
  'React', 'TypeScript', 'Node.js', 'Python', 'Go', 'Java', 'Kotlin', 'Swift', 'React Native',
  'Flutter', 'Vue', 'PostgreSQL', 'Docker', 'Kubernetes', 'SQL', 'Figma', 'QA', '1С',
];
export const FORMATS: Record<Format, string> = { remote: 'Удалённо', hybrid: 'Гибрид', office: 'Офис' };
export const LEVELS: Record<Level, string> = { junior: 'Junior', middle: 'Middle', senior: 'Senior', lead: 'Lead' };
export const STATUSES: Record<Status, string> = {
  sent: 'Отправлен', viewed: 'Просмотрен', interview: 'Интервью', rejected: 'Отказ',
};
export const STATUS_ORDER: Status[] = ['sent', 'viewed', 'interview', 'rejected'];

/** Ступени зарплаты совпадают с гистограммой сервера */
export const SALARY_STEPS = Array.from({ length: 12 }, (_, i) => 200 + i * 200);

export const EMPTY_RESUME: Resume = {
  name: '', position: '', city: '', salary: '', contact: '', about: '', skills: [], experience: [], education: '', languages: [],
};

/** Общеевропейская шкала владения языком */
export const LANGUAGE_LEVELS: Record<LanguageLevel, string> = {
  A1: 'A1 · начальный', A2: 'A2 · элементарный', B1: 'B1 · средний', B2: 'B2 · выше среднего',
  C1: 'C1 · продвинутый', C2: 'C2 · в совершенстве', native: 'Родной',
};
export const levelShort = (l: LanguageLevel) => (l === 'native' ? 'родной' : l);
export const COMMON_LANGUAGES = ['Казахский', 'Русский', 'Английский', 'Китайский', 'Турецкий', 'Немецкий'];

export function resumeProgress(r: Resume): number {
  const parts = [
    r.name, r.position, r.city, r.salary, r.contact, r.about, r.education,
    r.skills.length >= 3, r.experience.some((e) => e.role && e.company),
  ];
  return Math.round((parts.filter((p) => (typeof p === 'string' ? p.trim() : p)).length / parts.length) * 100);
}

export const REPORT_REASONS: Record<string, string> = {
  fake: 'Ненастоящая',
  fraud: 'Мошенничество',
  discrimination: 'Дискриминация',
  offensive: 'Оскорбления',
  spam: 'Спам',
  other: 'Другое',
};

export const QUIZ_TITLES: Record<string, string> = { javascript: 'JavaScript', python: 'Python', java: 'Java' };
