import type { TemplateKind } from './types';

export const KINDS: Record<TemplateKind, string> = { interview: 'Приглашение', reject: 'Отказ', message: 'Сообщение' };
export const KIND_ORDER: TemplateKind[] = ['interview', 'reject', 'message'];

export type TemplateVars = { name: string; vacancy: string; company: string };

/** Подставляет {имя}, {вакансия} и {компания}. Пустое имя не оставляет висящую запятую. */
export function fillTemplate(body: string, v: TemplateVars): string {
  const name = v.name.trim().split(/\s+/)[0] ?? '';
  return body
    .replace(/,?\s*\{имя\}/g, (m) => (name ? m.replace('{имя}', name) : ''))
    .replaceAll('{вакансия}', v.vacancy)
    .replaceAll('{компания}', v.company);
}
