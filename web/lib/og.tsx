import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };

// Шрифт сайта, сохранённый в TTF: картинки рисуются без браузера, woff2 там не читается
const fonts = Promise.all([
  readFile(join(process.cwd(), 'assets/onest-500.ttf')),
  readFile(join(process.cwd(), 'assets/onest-800.ttf')),
]);

type Card = { title: string; accent?: string; footer?: string; tags?: string[] };

/** Превью для соцсетей и мессенджеров в цветах сайта */
export async function ogImage({ title, accent, footer, tags = [] }: Card) {
  const [regular, bold] = await fonts;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#b2f7fe', fontFamily: 'Onest', padding: 64 }}>
        <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1.2 }}>Mogg Work</div>
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center', gap: 18 }}>
          <div style={{ fontSize: title.length > 40 ? 64 : 80, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2.5, maxWidth: 1050 }}>{title}</div>
          {accent && <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: -1.2, color: '#000' }}>{accent}</div>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {footer && (
            <div style={{ display: 'flex', background: '#000', color: '#fff', borderRadius: 99, padding: '16px 30px', fontSize: 30, fontWeight: 500 }}>{footer}</div>
          )}
          {tags.slice(0, 4).map((t) => (
            <div key={t} style={{ display: 'flex', background: '#9be3eb', borderRadius: 99, padding: '16px 26px', fontSize: 28, fontWeight: 500 }}>{t}</div>
          ))}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Onest', data: regular, weight: 500, style: 'normal' },
        { name: 'Onest', data: bold, weight: 800, style: 'normal' },
      ],
    },
  );
}
