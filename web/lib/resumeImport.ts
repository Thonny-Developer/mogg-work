import { COMMON_LANGUAGES, STACKS } from './dict';
import type { Experience, Language, LanguageLevel, Resume } from './types';

/** Текст PDF построчно. pdf.js грузится только когда человек выбрал файл. */
export async function pdfLines(file: File): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' });
  }
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const lines: string[] = [];
  try {
    for (let n = 1; n <= Math.min(doc.numPages, 6); n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      let line = '';
      for (const item of content.items) {
        if (!('str' in item)) continue;
        line += item.str;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
        }
      }
      if (line) lines.push(line);
    }
  } finally {
    await task.destroy();
  }
  return lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const CITIES: Record<string, string> = {
  алматы: 'Алматы', almaty: 'Алматы', астана: 'Астана', astana: 'Астана', 'нур-султан': 'Астана', шымкент: 'Шымкент', shymkent: 'Шымкент',
  караганда: 'Караганда', караганды: 'Караганда', karaganda: 'Караганда', актобе: 'Актобе', aktobe: 'Актобе', тараз: 'Тараз', павлодар: 'Павлодар',
  'усть-каменогорск': 'Усть-Каменогорск', 'өскемен': 'Усть-Каменогорск', семей: 'Семей', атырау: 'Атырау', atyrau: 'Атырау', костанай: 'Костанай',
  кызылорда: 'Кызылорда', уральск: 'Уральск', орал: 'Уральск', петропавловск: 'Петропавловск', актау: 'Актау', aktau: 'Актау',
  туркестан: 'Туркестан', талдыкорган: 'Талдыкорган', экибастуз: 'Экибастуз',
};

// Особые случаи: Go и 1С легко спутать с обычными словами
const SKILL_PATTERNS: Record<string, RegExp> = {
  Go: /(^|[^\p{L}])(Go|Golang)(?![\p{L}+#])/u,
  '1С': /(^|[^\p{L}\d])1[СC](?![\p{L}])/u,
  QA: /(^|[^\p{L}])(QA|тестировщик|тестирование)(?![\p{L}])/iu,
  'Node.js': /node\.?js/i,
  'React Native': /react[\s-]?native/i,
  React: /(^|[^\p{L}])react(?![\s-]?native)(?![\p{L}])/iu,
  SQL: /(^|[^\p{L}])(SQL|MySQL|MS SQL)(?![\p{L}])/u,
  Kubernetes: /kubernetes|\bk8s\b/i,
};
const skillPattern = (s: string) =>
  SKILL_PATTERNS[s] ?? new RegExp(`(^|[^\\p{L}])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu');

const HEADING = /^(о себе|обо мне|about( me)?|summary|профиль|цель|опыт( работы)?|work experience|experience|employment|образование|education|навыки|ключевые навыки|skills|технологии|стек|языки|знание языков|languages|сертификаты|certificates|курсы|courses|контакты|contacts?|проекты|projects|дополнительно|additional)\s*:?$/i;
const section = (lines: string[], name: RegExp) => {
  const start = lines.findIndex((l) => HEADING.test(l) && name.test(l));
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => HEADING.test(l));
  return end < 0 ? rest : rest.slice(0, end);
};

const MONTH = '(янв|фев|мар|апр|ма[йя]|июн|июл|авг|сен|окт|ноя|дек|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[\\p{L}.]*';
const PERIOD = new RegExp(
  `((${MONTH}\\s*)?((0?[1-9]|1[0-2])[./])?(19|20)\\d{2})\\s*[-–—]\\s*((${MONTH}\\s*)?((0?[1-9]|1[0-2])[./])?(19|20)\\d{2}|н\\.?\\s?в\\.?|по\\s+настоящее\\s+время|настоящее\\s+время|сейчас|present|now|current)`,
  'iu',
);

const POSITION = /(разработчик|программист|developer|engineer|инженер|тестировщик|qa|аналитик|analyst|дизайнер|designer|devops|тимлид|team ?lead|архитектор|architect|администратор|специалист|менеджер)/i;
const clip = (s: string, n: number) => s.trim().slice(0, n);

/**
 * Угадывает поля резюме по тексту. Ошибается на необычной вёрстке, поэтому результат
 * не сохраняется сам: человек видит, что нашлось, и подтверждает.
 */
export function parseResume(lines: string[]): Partial<Resume> {
  const text = lines.join('\n');
  const out: Partial<Resume> = {};

  const email = text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0];
  const phone = text.match(/(\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/)?.[0];
  if (email || phone) out.contact = clip(email ?? phone!, 160);

  const name = lines.slice(0, 8).find((l) => /^[\p{Lu}][\p{Ll}-]+(\s[\p{Lu}][\p{Ll}-]+){1,2}$/u.test(l) && !POSITION.test(l) && !CITIES[l.toLowerCase()]);
  if (name) out.name = clip(name, 120);

  const position = lines.slice(0, 15).find((l) => POSITION.test(l) && l.length <= 80 && !l.includes('@') && !PERIOD.test(l));
  if (position) out.position = clip(position.replace(/^(должность|позиция|position)\s*:?\s*/i, ''), 120);

  for (const word of text.toLowerCase().split(/[^\p{L}-]+/u)) {
    if (CITIES[word]) {
      out.city = CITIES[word];
      break;
    }
  }

  const salary = text.match(/(\d[\d\s]{2,8})\s*(тг|тенге|₸|kzt)/i);
  if (salary) {
    const sum = Number(salary[1]!.replace(/\s/g, ''));
    const thousands = sum >= 10_000 ? Math.round(sum / 1000) : sum;
    if (thousands >= 85 && thousands <= 99_999) out.salary = String(thousands);
  }

  const skills = STACKS.filter((s) => skillPattern(s).test(text));
  if (skills.length) out.skills = skills;

  const about = section(lines, /о себе|обо мне|about|summary|профиль|цель/i).join(' ');
  if (about) out.about = clip(about, 2000);

  const education = section(lines, /образование|education/i).join(', ');
  if (education) out.education = clip(education, 1000);

  const experience = parseExperience(section(lines, /опыт|experience|employment/i));
  if (experience.length) out.experience = experience;

  const languages = parseLanguages(section(lines, /язык|languages/i));
  if (languages.length) out.languages = languages;

  return out;
}

/** Каждое место работы начинается со строки, где есть срок. Строка рядом со сроком — должность и компания. */
function parseExperience(lines: string[]): Experience[] {
  const starts = lines.map((l, i) => (PERIOD.test(l) ? i : -1)).filter((i) => i >= 0);
  return starts.slice(0, 30).map((start, n) => {
    const end = starts[n + 1] ?? lines.length;
    const head = lines[start]!;
    const period = head.match(PERIOD)![0];
    const rest = head.replace(period, '').replace(/^[\s,|–—-]+|[\s,|–—-]+$/g, '');
    // Строка над сроком относится к этому месту, если она не хвост прошлого описания
    const above = start > 0 && !(n > 0 && starts[n - 1] === start - 1) && lines[start - 1]!.length <= 80 ? lines[start - 1]! : '';
    const body = lines.slice(start + 1, end - (n + 1 < starts.length && lines[end - 1]!.length <= 80 ? 1 : 0));
    const titles = [rest, above, body[0] ?? ''].filter(Boolean);
    const role = titles.find((t) => POSITION.test(t)) ?? titles[0] ?? '';
    const company = titles.find((t) => t !== role && t.length <= 80) ?? '';
    const details = body.filter((l) => l !== role && l !== company).join('\n');
    return {
      id: `pdf-${n}-${Date.now().toString(36)}`,
      role: clip(role, 120), company: clip(company, 120), period: clip(period, 60), details: clip(details, 2000),
    };
  });
}

const LEVEL_WORDS: [RegExp, LanguageLevel][] = [
  [/родной|native/i, 'native'], [/\bC2\b|свободн|fluent/i, 'C2'], [/\bC1\b|advanced|продвинут/i, 'C1'],
  [/\bB2\b|upper/i, 'B2'], [/\bB1\b|intermediate|средн/i, 'B1'], [/\bA2\b|elementary|базов/i, 'A2'], [/\bA1\b|beginner|начальн/i, 'A1'],
];
const LANG_NAMES: Record<string, string> = { english: 'Английский', russian: 'Русский', kazakh: 'Казахский', chinese: 'Китайский', turkish: 'Турецкий', german: 'Немецкий' };

function parseLanguages(lines: string[]): Language[] {
  const found: Language[] = [];
  for (const line of lines.flatMap((l) => l.split(/[;,]/))) {
    const lower = line.toLowerCase();
    const name = COMMON_LANGUAGES.find((n) => lower.includes(n.toLowerCase().slice(0, 5))) ??
      Object.entries(LANG_NAMES).find(([k]) => lower.includes(k))?.[1];
    if (!name || found.some((l) => l.name === name)) continue;
    const level = LEVEL_WORDS.find(([re]) => re.test(line))?.[1] ?? 'B1';
    found.push({ name, level });
  }
  return found.slice(0, 10);
}

/** Заполняет только пустые поля: то, что человек уже написал сам, не трогаем */
export function mergeResume(current: Resume, found: Partial<Resume>): Resume {
  const keep = <K extends keyof Resume>(k: K) => (current[k] && String(current[k]).trim() ? current[k] : found[k] ?? current[k]);
  return {
    ...current,
    name: keep('name'), position: keep('position'), city: keep('city'), contact: keep('contact'),
    salary: keep('salary'), about: keep('about'), education: keep('education'),
    skills: [...new Set([...current.skills, ...(found.skills ?? [])])],
    experience: current.experience.some((e) => e.role || e.company) ? current.experience : found.experience ?? current.experience,
    languages: current.languages?.length ? current.languages : found.languages ?? current.languages,
  };
}
