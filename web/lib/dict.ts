import type { Format, Level, Resume, Status } from './types';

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
  name: '', position: '', city: '', salary: '', contact: '', about: '', skills: [], experience: [], education: '',
};

export function resumeProgress(r: Resume): number {
  const parts = [
    r.name, r.position, r.city, r.salary, r.contact, r.about, r.education,
    r.skills.length >= 3, r.experience.some((e) => e.role && e.company),
  ];
  return Math.round((parts.filter((p) => (typeof p === 'string' ? p.trim() : p)).length / parts.length) * 100);
}
