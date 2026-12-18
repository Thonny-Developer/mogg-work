'use client';

import { useState } from 'react';
import { IoHeart, IoHeartOutline } from 'react-icons/io5';

import { send } from '@/lib/client';

/** Сердечко на вакансии. Состояние меняется сразу, при ошибке возвращается. */
export function SaveVacancy({ id, initial }: { id: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState('');
  const toggle = async () => {
    const next = !on;
    setOn(next);
    setError('');
    try {
      await send(next ? 'PUT' : 'DELETE', `/me/favorites/${id}`);
    } catch (e) {
      setOn(!next);
      setError((e as Error).message);
    }
  };
  return (
    <div>
      <button className={on ? 'pill pill-white save-on' : 'pill pill-white'} aria-pressed={on} onClick={toggle}>
        {on ? 'В избранном' : 'В избранное'} <span className="disc" aria-hidden>{on ? <IoHeart /> : <IoHeartOutline />}</span>
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
