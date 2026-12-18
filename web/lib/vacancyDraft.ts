import type { Format, Level } from './types';

export type VacancyDraft = {
  company: string; city: string; title: string; from: string; to: string; format: Format; level: Level; stack: string[];
  about: string; tasks: string; needs: string;
};

export const blankVacancy = (company: string, city: string): VacancyDraft => ({
  company, city, title: '', from: '', to: '', format: 'office', level: 'middle', stack: [], about: '', tasks: '', needs: '',
});
