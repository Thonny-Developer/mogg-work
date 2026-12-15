const NBSP = ' ';

/** Без Intl: на Android он заметно медленнее в длинных списках */
export function groupDigits(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function salaryRange(from: number, to: number): string {
  if (from === to) return `${groupDigits(from * 1000)}${NBSP}₸`;
  return `${groupDigits(from)}–${groupDigits(to)}${NBSP}тыс.${NBSP}₸`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

export const vacanciesWord = (n: number) => plural(n, 'вакансия', 'вакансии', 'вакансий');

export function ago(time: number, now = Date.now()): string {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  if (time >= midnight) return 'Сегодня';
  const days = Math.ceil((midnight - time) / 86_400_000);
  if (days === 1) return 'Вчера';
  return `${days}${NBSP}${plural(days, 'день', 'дня', 'дней')} назад`;
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}
