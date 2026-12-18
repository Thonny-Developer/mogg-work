/** Событие календаря в формате iCalendar: открывается в Google, Apple и Outlook */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`);
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// Строки длиннее 75 байт по стандарту переносятся с пробелом в начале следующей
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  // Пара «\,» неделима: перенос между ними ломает строку
  for (const ch of line.match(/\\.|[\s\S]/gu) ?? []) {
    if (Buffer.byteLength(cur + ch) > 74) {
      out.push(cur);
      cur = ' ';
    }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

export function interviewIcs(e: { uid: string; start: Date; minutes: number; title: string; place: string; url: string }): string {
  const end = new Date(e.start.getTime() + e.minutes * 60_000);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mogg Work//Interview//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}@moggwork`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`,
    ...(e.place ? [`LOCATION:${esc(e.place)}`] : []),
    `DESCRIPTION:${esc(`Переписка: ${e.url}`)}`, `URL:${e.url}`,
    'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Интервью через 30 минут', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

/** «пн, 22 дек., 15:00» по времени Алматы */
export const almaty = (d: Date) =>
  d.toLocaleString('ru-RU', { timeZone: 'Asia/Almaty', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
