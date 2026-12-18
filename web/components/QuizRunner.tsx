'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IoAlertCircle, IoArrowBack, IoArrowForward, IoShieldCheckmark, IoTimeOutline } from 'react-icons/io5';

import { send } from '@/lib/client';
import { LEVELS } from '@/lib/dict';
import type { QuizAttempt } from '@/lib/types';

const BLOCKED_KEYS = new Set(['c', 'v', 'x', 'a', 'p', 's', 'u', 'f']);
const when = (t: number) => new Date(t).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const leaveFullscreen = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
};

/**
 * Прохождение теста. Прокторинг на стороне браузера: полноэкранный режим, запрет копирования,
 * учёт ухода со вкладки. Счёт нарушений и решение о провале — на сервере.
 */
export function QuizRunner({ initial }: { initial: QuizAttempt }) {
  const [attempt, setAttempt] = useState(initial);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(initial.answers ?? {});
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [finishing, setFinishing] = useState(false);
  const offset = useRef((initial.now ?? Date.now()) - Date.now());
  const lastViolation = useRef(0);
  // Окно confirm() снимает фокус со страницы: это не нарушение
  const dialog = useRef(false);
  const [fullscreen, setFullscreen] = useState(true);
  useEffect(() => setFullscreen(document.fullscreenEnabled), []);
  const active = attempt.status === 'active';

  const reload = useCallback(async () => {
    const next = await send<QuizAttempt>('GET', `/quiz-attempts/${attempt.id}`);
    setAttempt(next);
    if (next.status !== 'active') leaveFullscreen();
  }, [attempt.id]);

  const finish = useCallback(async () => {
    setFinishing(true);
    try {
      await send('POST', `/quiz-attempts/${attempt.id}/finish`);
      await reload();
    } catch (e) {
      setError((e as Error).message);
      setFinishing(false);
    }
  }, [attempt.id, reload]);

  const violation = useCallback(async (kind: 'fullscreen' | 'hidden') => {
    // Уход со вкладки часто сразу выводит и из полноэкранного режима: это одно нарушение
    if (Date.now() - lastViolation.current < 2000) return;
    lastViolation.current = Date.now();
    try {
      const r = await send<{ status: string; violations: number }>('POST', `/quiz-attempts/${attempt.id}/violation`, { kind });
      if (r.status !== 'active') return reload();
      setAttempt((a) => ({ ...a, violations: r.violations }));
      setWarning(kind === 'fullscreen'
        ? 'Вы вышли из полноэкранного режима. Это первое предупреждение: при следующем нарушении тест закончится.'
        : 'Вы переходили на другую вкладку или окно. Это первое предупреждение: при следующем нарушении тест закончится.');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [attempt.id, reload]);

  // Прокторинг работает, только пока тест идёт и человек нажал «Начать»
  useEffect(() => {
    if (!active || !started) return;
    const block = (e: Event) => e.preventDefault();
    const keys = (e: KeyboardEvent) => {
      if (((e.ctrlKey || e.metaKey) && BLOCKED_KEYS.has(e.key.toLowerCase())) || e.key === 'F12' || e.key === 'PrintScreen') e.preventDefault();
    };
    const onFullscreen = () => { if (!document.fullscreenElement && document.fullscreenEnabled) violation('fullscreen'); };
    const onVisibility = () => { if (document.visibilityState === 'hidden') violation('hidden'); };
    const onBlur = () => { if (!dialog.current) violation('hidden'); };
    for (const ev of ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart'] as const) document.addEventListener(ev, block);
    document.addEventListener('keydown', keys);
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      for (const ev of ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart'] as const) document.removeEventListener(ev, block);
      document.removeEventListener('keydown', keys);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [active, started, violation]);

  // Таймер по часам сервера: время на устройстве может отличаться
  const left = (attempt.deadline ?? 0) - (now + offset.current);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);
  useEffect(() => {
    if (active && attempt.deadline && left <= 0 && !finishing) finish();
  }, [active, attempt.deadline, left, finishing, finish]);

  useEffect(() => leaveFullscreen, []);

  if (!active) return <Result attempt={attempt} />;

  const questions = attempt.questions ?? [];
  const begin = async () => {
    setError('');
    if (fullscreen) {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        return setError('Браузер не дал включить полноэкранный режим. Разрешите его и нажмите ещё раз.');
      }
    }
    setStarted(true);
  };

  if (!started) {
    return (
      <main className="quiz-run quiz-intro">
        <div className="quiz-box stack-l">
          <h1>{attempt.title} {LEVELS[attempt.level]}</h1>
          <p>{questions.length} вопросов. Осталось <strong>{clock(left)}</strong>: время идёт с момента старта, даже если закрыть страницу.</p>
          <p className="muted">Тест откроется на весь экран. Не выходите из него и не переключайтесь на другие окна: первое нарушение — предупреждение, второе заканчивает тест. Копирование и вставка отключены.</p>
          {!!attempt.violations && <p className="notice">Нарушений уже: {attempt.violations} из {attempt.maxViolations}.</p>}
          <button className="pill" onClick={begin}>{Object.keys(answers).length ? 'Вернуться к тесту' : 'Начать'}</button>
          {!fullscreen && <p className="muted">Ваш браузер не умеет полноэкранный режим. Следим только за переключением вкладок.</p>}
          {error && <p className="field-error" role="alert">{error}</p>}
          <Link href="/tests" className="link">Ко всем тестам</Link>
        </div>
      </main>
    );
  }

  const q = questions[index]!;
  const answered = Object.keys(answers).length;
  const choose = async (choice: number) => {
    const before = answers[q.id];
    setAnswers((a) => ({ ...a, [q.id]: choice }));
    try {
      await send('POST', `/quiz-attempts/${attempt.id}/answers`, { question: q.id, choice });
    } catch (e) {
      setAnswers((a) => {
        const next = { ...a };
        if (before === undefined) delete next[q.id];
        else next[q.id] = before;
        return next;
      });
      setError((e as Error).message);
      // Время вышло или тест закончен на сервере
      reload().catch(() => {});
    }
  };

  return (
    <main className="quiz-run" aria-live="polite">
      <header className="quiz-bar">
        <strong>{attempt.title} {LEVELS[attempt.level]}</strong>
        <span className={left < 60_000 ? 'quiz-clock quiz-clock-low' : 'quiz-clock'}><IoTimeOutline aria-hidden /> {clock(left)}</span>
        <span className="muted">Отвечено {answered} из {questions.length}</span>
      </header>

      <div className="quiz-box">
        <p className="muted">Вопрос {index + 1} из {questions.length}</p>
        <h2>{q.text}</h2>
        {q.code && <pre className="quiz-code"><code>{q.code}</code></pre>}
        <div className="quiz-options" role="radiogroup" aria-label="Варианты ответа">
          {q.options.map((o, i) => (
            <button key={i} role="radio" aria-checked={answers[q.id] === i} className={answers[q.id] === i ? 'quiz-option quiz-option-on' : 'quiz-option'} onClick={() => choose(i)}>
              <span className="quiz-letter">{'АБВГД'[i]}</span> <code>{o}</code>
            </button>
          ))}
        </div>

        <nav className="quiz-dots" aria-label="Вопросы">
          {questions.map((x, i) => (
            <button key={x.id} aria-label={`Вопрос ${i + 1}${answers[x.id] !== undefined ? ', есть ответ' : ''}`} aria-current={i === index}
              className={['quiz-dot', answers[x.id] !== undefined && 'quiz-dot-done', i === index && 'quiz-dot-on'].filter(Boolean).join(' ')}
              onClick={() => setIndex(i)}>{i + 1}</button>
          ))}
        </nav>

        <div className="links quiz-nav">
          <button className="link" disabled={index === 0} onClick={() => setIndex(index - 1)}><IoArrowBack aria-hidden /> Назад</button>
          {index < questions.length - 1 ? (
            <button className="pill pill-white" onClick={() => setIndex(index + 1)}>Дальше <IoArrowForward aria-hidden /></button>
          ) : (
            <button className="pill" disabled={finishing} onClick={() => {
              if (answered < questions.length) {
                dialog.current = true;
                const ok = confirm(`Без ответа ${questions.length - answered}. Закончить тест?`);
                setTimeout(() => { dialog.current = false; }, 300);
                if (!ok) return;
              }
              finish();
            }}>{finishing ? 'Проверяем' : 'Закончить тест'}</button>
          )}
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
      </div>

      {warning && (
        <div className="quiz-warning" role="alertdialog" aria-modal="true" aria-labelledby="quiz-warning-text">
          <div className="quiz-box stack-l">
            <IoAlertCircle aria-hidden className="quiz-warning-icon" />
            <p id="quiz-warning-text">{warning}</p>
            <button className="pill" onClick={async () => {
              if (document.fullscreenEnabled && !document.fullscreenElement) {
                await document.documentElement.requestFullscreen().catch(() => {});
              }
              setWarning('');
            }}>Продолжить тест</button>
          </div>
        </div>
      )}
    </main>
  );
}

function Result({ attempt: a }: { attempt: QuizAttempt }) {
  const passed = a.status === 'passed';
  return (
    <main className="quiz-run quiz-intro">
      <div className="quiz-box stack-l">
        <p className="muted">{a.title} {LEVELS[a.level]}</p>
        <h1>{passed ? 'Тест сдан' : a.status === 'violated' ? 'Тест остановлен' : 'Не хватило баллов'}</h1>
        <p className="big">{a.score ?? 0}%</p>
        <p>Верных ответов: {a.right} из {a.total}. Чтобы сдать, нужно {a.pass}%.</p>
        {a.status === 'violated' && <p className="notice">Тест закончился из-за нарушений: выход из полноэкранного режима или переход на другую вкладку.</p>}
        {passed ? (
          <p><IoShieldCheckmark aria-hidden /> Отметка появилась в резюме. Работодатели увидят её в откликах и каталоге.</p>
        ) : (
          a.retryAt && <p>Пересдать можно {when(a.retryAt)}.</p>
        )}
        <div className="links">
          {passed && <Link href="/resume" className="pill">К резюме</Link>}
          <Link href="/tests" className={passed ? 'link' : 'pill'}>Ко всем тестам</Link>
        </div>
      </div>
    </main>
  );
}
