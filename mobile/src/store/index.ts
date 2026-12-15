import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Experience, Resume } from '@/data/types';

import { debouncedStorage } from './storage';

const EMPTY_RESUME: Resume = {
  name: '', position: '', city: '', salary: '', contact: '', about: '', skills: [], experience: [], education: '',
};

type State = {
  hydrated: boolean;
  onboarded: boolean;
  resume: Resume;
  /** Есть правки, которых ещё нет на сервере */
  resumeDirty: boolean;

  finishOnboarding: () => void;
  setResume: (patch: Partial<Resume>) => void;
  toggleSkill: (skill: string) => void;
  addExperience: () => void;
  updateExperience: (id: string, patch: Partial<Experience>) => void;
  removeExperience: (id: string) => void;
  clearResume: () => void;
};

export const useStore = create<State>()(
  persist(
    (set) => {
      const edit = (change: (r: Resume) => Partial<Resume>) =>
        set((s) => ({ resume: { ...s.resume, ...change(s.resume) }, resumeDirty: true }));
      return {
        hydrated: false,
        onboarded: false,
        resume: EMPTY_RESUME,
        resumeDirty: false,

        finishOnboarding: () => set({ onboarded: true }),
        setResume: (patch) => edit(() => patch),
        toggleSkill: (skill) =>
          edit((r) => ({ skills: r.skills.includes(skill) ? r.skills.filter((x) => x !== skill) : [...r.skills, skill] })),
        addExperience: () =>
          edit((r) => ({ experience: [...r.experience, { id: `e${Date.now()}`, role: '', company: '', period: '', details: '' }] })),
        updateExperience: (id, patch) =>
          edit((r) => ({ experience: r.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
        removeExperience: (id) => edit((r) => ({ experience: r.experience.filter((e) => e.id !== id) })),
        clearResume: () => set({ resume: EMPTY_RESUME, resumeDirty: false }),
      };
    },
    {
      name: 'mogg-work',
      version: 2,
      // Первая версия хранила отклики и вакансии на телефоне, теперь они на сервере
      migrate: (old) => {
        const { onboarded, resume } = (old ?? {}) as Partial<State>;
        return { onboarded: !!onboarded, resume: resume ?? EMPTY_RESUME, resumeDirty: !!resume?.name } as State;
      },
      storage: createJSONStorage(() => debouncedStorage),
      partialize: ({ onboarded, resume, resumeDirty }) => ({ onboarded, resume, resumeDirty }),
      // Даже при повреждённом хранилище приложение должно открыться
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

/** Чего не хватает в резюме, чтобы откликнуться */
export function missingForApply(r: Resume): string[] {
  const out: string[] = [];
  if (!r.name.trim()) out.push('имя');
  if (!r.position.trim()) out.push('должность');
  if (!r.contact.trim()) out.push('контакт');
  return out;
}

export function resumeProgress(r: Resume): number {
  const parts = [
    r.name, r.position, r.city, r.salary, r.contact, r.about, r.education,
    r.skills.length >= 3, r.experience.some((e) => e.role && e.company),
  ];
  return Math.round((parts.filter((p) => (typeof p === 'string' ? p.trim() : p)).length / parts.length) * 100);
}
