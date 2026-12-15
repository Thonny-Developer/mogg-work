import type { Format, Level, Status } from './types';

export const STACKS = [
  'React', 'TypeScript', 'Node.js', 'Python', 'Go', 'Java', 'Kotlin', 'Swift', 'React Native',
  'Flutter', 'Vue', 'PostgreSQL', 'Docker', 'Kubernetes', 'SQL', 'Figma', 'QA', '1С',
] as const;

export const FORMATS: Record<Format, string> = { remote: 'Удалённо', hybrid: 'Гибрид', office: 'Офис' };

export const LEVELS: Record<Level, string> = {
  junior: 'Junior', middle: 'Middle', senior: 'Senior', lead: 'Lead',
};

export const STATUSES: Record<Status, string> = {
  sent: 'Отправлен', viewed: 'Просмотрен', interview: 'Интервью', rejected: 'Отказ',
};

export const STATUS_ORDER: Status[] = ['sent', 'viewed', 'interview', 'rejected'];
