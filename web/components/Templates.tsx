'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IoAdd } from 'react-icons/io5';

import { ApiFail, send } from '@/lib/client';
import { KIND_ORDER, KINDS } from '@/lib/templates';
import type { ReplyTemplate, TemplateKind } from '@/lib/types';

import { Field } from './Field';
import { Chip } from './Filters';
import { Disc, Empty, Split } from './ui';

type Draft = Omit<ReplyTemplate, 'id'> & { id: string | null };
const blank = (kind: TemplateKind): Draft => ({ id: null, kind, title: '', body: '' });

/** Шаблоны ответов: приглашение, отказ и обычное сообщение */
export function Templates({ initial }: { initial: ReplyTemplate[] }) {
  const [items, setItems] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setErrors({});
    try {
      const body = { kind: draft.kind, title: draft.title, body: draft.body };
      const saved = draft.id
        ? await send<ReplyTemplate>('PUT', `/me/templates/${draft.id}`, body)
        : await send<ReplyTemplate>('POST', '/me/templates', body);
      setItems((list) => (draft.id ? list.map((x) => (x.id === saved.id ? saved : x)) : [...list, saved]));
      setDraft(null);
    } catch (e) {
      setErrors(e instanceof ApiFail && Object.keys(e.fields).length ? e.fields : { body: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await send('DELETE', `/me/templates/${id}`);
      setItems((list) => list.filter((x) => x.id !== id));
      if (draft?.id === id) setDraft(null);
    } catch (e) {
      setErrors({ body: (e as Error).message });
    }
  };

  return (
    <Split
      scroll
      aside={
        <div className="stack-l">
          <div>
            <h1>Шаблоны ответов</h1>
            <p className="muted">
              Вставляются в переписку одним нажатием, текст можно поправить перед отправкой. Вместо {'{имя}'}, {'{вакансия}'} и {'{компания}'}{' '}
              подставятся имя кандидата, должность и название компании.
            </p>
          </div>
          {draft ? (
            <form className="card pop" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <fieldset className="choice">
                <legend>Для чего</legend>
                <div className="chips">
                  {KIND_ORDER.map((k) => <Chip key={k} label={KINDS[k]} on={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })} />)}
                </div>
              </fieldset>
              <Field label="Название" maxLength={80} value={draft.title} error={errors.title} onText={(title) => setDraft({ ...draft, title })} />
              <Field area rows={7} label="Текст" maxLength={4000} value={draft.body} error={errors.body ?? errors.kind} onText={(body) => setDraft({ ...draft, body })} />
              <div className="apply-line">
                <button type="button" className="link" onClick={() => { setDraft(null); setErrors({}); }}>Отмена</button>
                <button className="pill" disabled={busy}>{busy ? 'Сохраняем' : 'Сохранить'}</button>
              </div>
            </form>
          ) : (
            <button className="pill" onClick={() => setDraft(blank('reject'))}>Новый шаблон <Disc><IoAdd /></Disc></button>
          )}
          <Link href="/hire" className="link">К вакансиям</Link>
        </div>
      }
    >
      {items.length ? (
        KIND_ORDER.map((k) => {
          const list = items.filter((x) => x.kind === k);
          if (!list.length) return null;
          return (
            <section key={k} className="tpl-group">
              <h2>{KINDS[k]}</h2>
              <ul className="tpl-list">
                {list.map((x) => (
                  <li key={x.id} className="tpl">
                    <strong>{x.title}</strong>
                    <p>{x.body}</p>
                    <div className="tpl-actions">
                      <button className="link" onClick={() => { setDraft(x); setErrors({}); }}>Изменить</button>
                      <button className="link danger" onClick={() => remove(x.id)}>Удалить</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      ) : (
        <Empty title="Шаблонов нет" text="Добавьте вежливый отказ или приглашение, чтобы отвечать кандидатам быстрее." />
      )}
    </Split>
  );
}
