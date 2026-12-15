import { create } from 'zustand';

import type { User } from '@/data/types';

/** Кто вошёл. `ready` становится true, когда прочитан сохранённый вход. */
export const useAuth = create<{ user: User | null; ready: boolean }>()(() => ({ user: null, ready: false }));
