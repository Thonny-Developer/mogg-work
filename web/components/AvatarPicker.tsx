'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { send, upload } from '@/lib/client';
import { shrinkImage } from '@/lib/image';

import { Avatar } from './Avatar';

/** Выбор фото: обрезаем в квадрат 320 пикселей прямо в браузере и отправляем */
export function AvatarPicker({ initial, name }: { initial: string | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const blob = await shrinkImage(file, 320, true);
      const { avatar } = await upload<{ avatar: string }>('PUT', '/me/avatar', blob);
      setSrc(avatar);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async () => {
    setError('');
    try {
      await send('DELETE', '/me/avatar');
      setSrc(null);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="avatar-picker">
      <Avatar src={src} name={name} size={88} />
      <div>
        <input ref={input} id="avatar-file" type="file" accept="image/jpeg,image/png,image/webp" className="sr" onChange={(e) => pick(e.target.files?.[0])} />
        <label htmlFor="avatar-file" className="pill pill-white" aria-disabled={busy}>{busy ? 'Загружаем' : src ? 'Сменить фото' : 'Загрузить фото'}</label>
        {src && !busy && <button type="button" className="link" onClick={remove}>Удалить</button>}
        {error && <p className="field-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}
