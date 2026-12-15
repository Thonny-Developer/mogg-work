const NBSP = ' ';

export const groupDigits = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

export const salaryRange = (from: number, to: number) =>
  from === to ? `${groupDigits(from * 1000)}${NBSP}₸` : `${groupDigits(from)}–${groupDigits(to)}${NBSP}тыс.${NBSP}₸`;

export function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}
export const vacanciesWord = (n: number) => plural(n, 'вакансия', 'вакансии', 'вакансий');

/** Считаем по времени Алматы, чтобы сервер и браузер всегда давали одно и то же */
export function ago(time: number): string {
  const OFFSET = 5 * 3_600_000;
  const day = (t: number) => Math.floor((t + OFFSET) / 86_400_000);
  const days = day(Date.now()) - day(time);
  if (days <= 0) return 'сегодня';
  if (days === 1) return 'вчера';
  return `${days}${NBSP}${plural(days, 'день', 'дня', 'дней')} назад`;
}
