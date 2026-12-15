'use client';

import { Disc } from '@/components/ui';

export default function ErrorPage() {
  return (
    <main className="plain">
      <h1>Не удалось загрузить страницу</h1>
      <p>Сервер не ответил. Подождите немного и попробуйте ещё раз.</p>
      <button className="pill" onClick={() => window.location.reload()}>Повторить <Disc /></button>
    </main>
  );
}
