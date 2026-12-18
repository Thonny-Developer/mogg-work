'use client';

import Link from 'next/link';
import { useState } from 'react';

import { send } from '@/lib/client';
import { REPORT_REASONS } from '@/lib/dict';
import { ago } from '@/lib/format';
import type { ReportItem } from '@/lib/types';

export function ModerationList({ initial }: { initial: ReportItem[] }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const act = async (item: ReportItem, action: 'hide' | 'dismiss' | 'ban') => {
    if (action === 'ban' && !confirm(`Заблокировать ${item.ownerEmail}? Все его вакансии закроются, резюме скроется.`)) return;
    setBusy(item.target);
    setError('');
    try {
      if (action === 'ban') {
        await send('POST', `/admin/users/${item.owner}/ban`);
        setItems((list) => list.filter((i) => i.owner !== item.owner));
      } else {
        await send('POST', '/admin/reports/resolve', { kind: item.kind, target: item.target, action });
        setItems((list) => list.filter((i) => i.target !== item.target));
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  if (!items.length) return <p className="apply-text">Новых жалоб нет</p>;
  return (
    <div className="stack-l">
      {error && <p className="field-error" role="alert">{error}</p>}
      {items.map((i) => (
        <article key={`${i.kind}:${i.target}`} className="card moderation">
          <div>
            <small className="muted">{i.kind === 'vacancy' ? 'Вакансия' : 'Резюме'} · {i.count} {plural(i.count)} · первая {ago(i.at)}</small>
            <h3><Link href={i.link} className="inline" target="_blank">{i.title || 'Без названия'}</Link></h3>
            <p>{i.subtitle}{i.ownerEmail && <span className="muted"> · {i.ownerEmail}</span>}</p>
          </div>
          <ul className="tags">{i.reasons.map((r) => <li key={r} className="tag">{REPORT_REASONS[r] ?? r}</li>)}</ul>
          {i.comments.length > 0 && <ul className="points">{i.comments.map((c, n) => <li key={n}>{c}</li>)}</ul>}
          <div className="links">
            <button className="pill pill-white" disabled={busy === i.target} onClick={() => act(i, 'hide')}>Снять</button>
            <button className="link" disabled={busy === i.target} onClick={() => act(i, 'dismiss')}>Нарушений нет</button>
            {i.owner && !i.ownerAdmin && <button className="link danger" disabled={busy === i.target} onClick={() => act(i, 'ban')}>Заблокировать автора</button>}
          </div>
        </article>
      ))}
    </div>
  );
}

const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'жалоба' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'жалобы' : 'жалоб');
