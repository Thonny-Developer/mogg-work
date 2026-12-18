'use client';

import { useEffect } from 'react';
import { IoDownload } from 'react-icons/io5';

import { Disc } from './ui';

/** PDF делает сам браузер: в окне печати выбирается «Сохранить как PDF» */
export function PrintButton({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button className="pill pill-white" onClick={() => window.print()}>
      Скачать PDF <Disc><IoDownload /></Disc>
    </button>
  );
}
