export type Format = 'remote' | 'hybrid' | 'office';
export type Level = 'junior' | 'middle' | 'senior' | 'lead';
export type Status = 'sent' | 'viewed' | 'interview' | 'rejected';

export type CompanyBrief = { id: string; name: string; field: string; city: string; color: string; mark: number };
export type Company = CompanyBrief & { people: string; founded: string; about: string };

export type VacancyBrief = {
  id: string; title: string; from: number; to: number; city: string; format: Format; level: Level; stack: string[];
  postedAt: number; closed: boolean; company: CompanyBrief;
};
export type Vacancy = VacancyBrief & {
  about: string; tasks: string[]; needs: string[]; mine: boolean;
  application: { id: string; status: Status; at: number } | null;
};
export type VacancyPage = { items: VacancyBrief[]; total: number; histogram: number[] };

export type Experience = { id: string; role: string; company: string; period: string; details: string };
export type Resume = {
  name: string; position: string; city: string; salary: string; contact: string; about: string; skills: string[];
  experience: Experience[]; education: string;
};
export type MyApplication = { id: string; status: Status; at: number; vacancy: VacancyBrief };
export type MyVacancy = VacancyBrief & { applications: number; fresh: number };
export type Applicant = { id: string; status: Status; at: number; resume: Resume };
export type User = { id: string; email: string };
