import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { COMPANIES } from '@/data/companies';
import type { Application, Company, Experience, OwnCompany, Resume, Vacancy } from '@/data/types';
import { SEED_VACANCIES } from '@/data/vacancies';

import { debouncedStorage } from './storage';

export const OWN_COMPANY_ID = 'own';
const DAY = 86_400_000;

const EMPTY_RESUME: Resume = {
  name: '', position: '', city: '', salary: '', contact: '', about: '', skills: [], experience: [], education: '',
};

// Стартовые отклики, чтобы раздел со статусами было видно сразу
const demoApplications = (): Application[] => [
  { vacancyId: 'v8', status: 'interview', at: Date.now() - DAY },
  { vacancyId: 'v17', status: 'viewed', at: Date.now() - 2 * DAY },
  { vacancyId: 'v10', status: 'viewed', at: Date.now() - 4 * DAY },
  { vacancyId: 'v13', status: 'rejected', at: Date.now() - 6 * DAY },
];

type State = {
  hydrated: boolean;
  onboarded: boolean;
  resume: Resume;
  applications: Application[];
  ownVacancies: Vacancy[];
  ownCompany: OwnCompany;

  finishOnboarding: () => void;
  setResume: (patch: Partial<Resume>) => void;
  toggleSkill: (skill: string) => void;
  addExperience: () => void;
  updateExperience: (id: string, patch: Partial<Experience>) => void;
  removeExperience: (id: string) => void;
  apply: (vacancyId: string) => void;
  withdraw: (vacancyId: string) => void;
  publish: (vacancy: Omit<Vacancy, 'id' | 'companyId' | 'postedAt'>, company: OwnCompany) => string;
  unpublish: (id: string) => void;
};

export const useStore = create<State>()(
  persist(
    (set) => ({
      hydrated: false,
      onboarded: false,
      resume: EMPTY_RESUME,
      applications: demoApplications(),
      ownVacancies: [],
      ownCompany: { name: '', city: '' },

      finishOnboarding: () => set({ onboarded: true }),
      setResume: (patch) => set((s) => ({ resume: { ...s.resume, ...patch } })),
      toggleSkill: (skill) =>
        set((s) => {
          const has = s.resume.skills.includes(skill);
          const skills = has ? s.resume.skills.filter((x) => x !== skill) : [...s.resume.skills, skill];
          return { resume: { ...s.resume, skills } };
        }),
      addExperience: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: [...s.resume.experience, { id: `e${Date.now()}`, role: '', company: '', period: '', details: '' }],
          },
        })),
      updateExperience: (id, patch) =>
        set((s) => ({
          resume: { ...s.resume, experience: s.resume.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)) },
        })),
      removeExperience: (id) =>
        set((s) => ({ resume: { ...s.resume, experience: s.resume.experience.filter((e) => e.id !== id) } })),
      apply: (vacancyId) =>
        set((s) =>
          s.applications.some((a) => a.vacancyId === vacancyId)
            ? s
            : { applications: [{ vacancyId, status: 'sent', at: Date.now() }, ...s.applications] },
        ),
      withdraw: (vacancyId) => set((s) => ({ applications: s.applications.filter((a) => a.vacancyId !== vacancyId) })),
      publish: (vacancy, company) => {
        const id = `own-${Date.now()}`;
        set((s) => ({
          ownCompany: company,
          ownVacancies: [{ ...vacancy, id, companyId: OWN_COMPANY_ID, postedAt: Date.now() }, ...s.ownVacancies],
        }));
        return id;
      },
      unpublish: (id) => set((s) => ({ ownVacancies: s.ownVacancies.filter((v) => v.id !== id) })),
    }),
    {
      name: 'mogg-work',
      version: 1,
      storage: createJSONStorage(() => debouncedStorage),
      partialize: ({ onboarded, resume, applications, ownVacancies, ownCompany }) => ({
        onboarded, resume, applications, ownVacancies, ownCompany,
      }),
      // Даже при повреждённом хранилище приложение должно открыться
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

const COMPANY_BY_ID = new Map(COMPANIES.map((c) => [c.id, c]));
const VACANCY_BY_ID = new Map(SEED_VACANCIES.map((v) => [v.id, v]));

export function useVacancies(): Vacancy[] {
  const own = useStore((s) => s.ownVacancies);
  return useMemo(() => (own.length ? [...own, ...SEED_VACANCIES] : SEED_VACANCIES), [own]);
}

export function useVacancy(id: string): Vacancy | undefined {
  const own = useStore((s) => s.ownVacancies.find((v) => v.id === id));
  return own ?? VACANCY_BY_ID.get(id);
}

export function useCompany(id: string): Company | undefined {
  const own = useStore((s) => s.ownCompany);
  return useMemo(() => {
    if (id !== OWN_COMPANY_ID) return COMPANY_BY_ID.get(id);
    return {
      id, name: own.name || 'Ваша компания', city: own.city, field: 'Работодатель', people: '', founded: '', about: '',
      color: '#FFFFFF', mark: 0,
    };
  }, [id, own]);
}

export const useApplication = (vacancyId: string) =>
  useStore((s) => s.applications.find((a) => a.vacancyId === vacancyId));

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
