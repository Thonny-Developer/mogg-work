import type { Metadata } from 'next';
import { IoShieldCheckmark } from 'react-icons/io5';

import { QuizStart } from '@/components/QuizStart';
import { Split } from '@/components/ui';
import { LEVELS } from '@/lib/dict';
import { load } from '@/lib/server';
import type { QuizCard, QuizRules } from '@/lib/types';

export const metadata: Metadata = { title: 'Тесты по языкам', robots: { index: false } };

const when = (t: number) => new Date(t).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export default async function TestsPage() {
  const { items, rules } = await load<{ items: QuizCard[]; rules: QuizRules }>('/quizzes', '/tests');
  return (
    <Split
      aside={
        <div className="stack-l">
          <h1>Тесты по языкам</h1>
          <p>Сданный тест появится в резюме отметкой «подтверждено». Работодатель увидит её в отклике и в каталоге.</p>
          <ul className="points quiz-rules">
            <li>{rules.questions} вопросов, {rules.minutes} минут. Чтобы сдать, нужно {rules.pass}% верных ответов.</li>
            <li>Тест идёт в полноэкранном режиме. Копировать и вставлять текст нельзя.</li>
            <li>Выход из полноэкранного режима, переход на другую вкладку, закрытие или обновление страницы — нарушение. Первое прощаем, на втором тест заканчивается.</li>
            <li>Не сдали или нарушили правила — пересдача через {rules.retryDays} дня.</li>
          </ul>
        </div>
      }
    >
      <h2>Выберите тест</h2>
      <div className="quiz-grid">
        {items.map((quiz) => (
          <section key={quiz.id} className="quiz-card">
            <h3>{quiz.title}</h3>
            {quiz.levels.map((l) => (
              <div key={l.level} className="quiz-level">
                <div>
                  <strong>{LEVELS[l.level]}</strong>
                  <p className="muted">
                    {l.passed !== null ? <><IoShieldCheckmark aria-hidden /> Сдан, {l.passed}%</>
                      : l.active ? 'Тест начат, время идёт'
                      : l.retryAt ? `Пересдача ${when(l.retryAt)}`
                      : l.last ? (l.last.status === 'violated' ? 'Прошлая попытка: нарушение правил' : `Прошлая попытка: ${l.last.score}%`)
                      : 'Ещё не проходили'}
                  </p>
                </div>
                {l.passed === null && !l.retryAt && <QuizStart quiz={quiz.id} level={l.level} resume={l.active} />}
              </div>
            ))}
          </section>
        ))}
      </div>
    </Split>
  );
}
