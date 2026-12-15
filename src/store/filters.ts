import { create } from 'zustand';

import type { Filters } from '@/lib/search';

const EMPTY: Filters = { query: '', stacks: [], minSalary: 0, remote: false };

type State = Filters & {
  setQuery: (query: string) => void;
  setMinSalary: (minSalary: number) => void;
  toggleStack: (stack: string) => void;
  toggleRemote: () => void;
  showStack: (stack: string) => void;
  reset: () => void;
};

/** Фильтры живут до закрытия приложения и не пишутся на диск */
export const useFilters = create<State>()((set) => ({
  ...EMPTY,
  setQuery: (query) => set({ query }),
  setMinSalary: (minSalary) => set({ minSalary }),
  toggleStack: (stack) =>
    set((s) => ({ stacks: s.stacks.includes(stack) ? s.stacks.filter((x) => x !== stack) : [...s.stacks, stack] })),
  toggleRemote: () => set((s) => ({ remote: !s.remote })),
  showStack: (stack) => set({ ...EMPTY, stacks: [stack] }),
  reset: () => set(EMPTY),
}));
