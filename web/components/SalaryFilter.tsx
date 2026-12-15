'use client';

import type { CSSProperties } from 'react';
import { IoCode } from 'react-icons/io5';

import { SALARY_STEPS } from '@/lib/dict';
import { groupDigits } from '@/lib/format';

export const salaryLabel = (i: number) => (i ? `от ${groupDigits(SALARY_STEPS[i] * 1000)} ₸` : 'Любая зарплата');

/**
 * Гистограмма вакансий и ползунок «от» в одном. Поверх столбцов лежит настоящий range,
 * поэтому клавиатура, тач и скринридер работают сами.
 */
export function SalaryFilter({ bars, index, onChange }: { bars: number[]; index: number; onChange: (i: number) => void }) {
  const max = Math.max(1, ...bars);
  return (
    <div className="salary" style={{ '--i': index, '--n': bars.length } as CSSProperties}>
      <div className="bars" aria-hidden>
        {bars.map((n, i) => (
          <span key={SALARY_STEPS[i]} className={i < index ? 'bar bar-off' : 'bar'}>
            <i style={{ '--h': n ? 0.24 + (n / max) * 0.76 : 0, '--d': i } as CSSProperties} />
          </span>
        ))}
      </div>
      <div className="rail" aria-hidden><span className="knob"><IoCode /></span></div>
      <input
        type="range" min={0} max={bars.length - 1} step={1} value={index}
        aria-label="Зарплата от" aria-valuetext={salaryLabel(index)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
