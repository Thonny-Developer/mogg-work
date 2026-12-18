'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { send } from '@/lib/client';

export function QuizStart({ quiz, level, resume }: { quiz: string; level: string; resume: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (resume) return <button className="pill pill-white" onClick={() => router.push(`/tests/${resume}`)}>Продолжить</button>;
  return (
    <div>
      <button className="pill pill-white" disabled={busy} onClick={async () => {
        setBusy(true);
        setError('');
        try {
          const { id } = await send<{ id: string }>('POST', `/quizzes/${quiz}/${level}/start`);
          router.push(`/tests/${id}`);
        } catch (e) {
          setError((e as Error).message);
          setBusy(false);
        }
      }}>{busy ? 'Готовим' : 'Начать'}</button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
