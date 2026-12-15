import Link from 'next/link';

import { load } from '@/lib/server';

type Doc = { title: string; updated: string; lead: string; sections: { title: string; text?: string[]; points?: string[] }[] };

/** Текст хранится на сервере, поэтому на сайте и в приложении он всегда один и тот же */
export async function Legal({ name }: { name: 'privacy' | 'terms' }) {
  const doc = await load<Doc>(`/legal/${name}`);
  return (
    <main className="split legal">
      <div className="sky">
        <div className="stack-l">
          <h1>{doc.title}</h1>
          <p>{doc.lead}</p>
          <p className="muted">Редакция от {doc.updated}</p>
          <nav aria-label="Содержание">
            <ol>{doc.sections.map((s, i) => <li key={s.title}><a href={`#s${i + 1}`}>{s.title}</a></li>)}</ol>
          </nav>
          {name === 'privacy'
            ? <Link href="/terms" className="link">Пользовательское соглашение</Link>
            : <Link href="/privacy" className="link">Политика конфиденциальности</Link>}
        </div>
      </div>
      <div className="sheet">
        <svg className="notch" viewBox="0 0 112 12" aria-hidden><path d="M0 0H112V1C90 1 78 12 56 12S22 1 0 1Z" /></svg>
        <article className="text">
          {doc.sections.map((s, i) => (
            <section key={s.title} id={`s${i + 1}`}>
              <h2>{s.title}</h2>
              {s.points && <ul className="points">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>}
              {s.text?.map((p) => <p key={p}>{p}</p>)}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
