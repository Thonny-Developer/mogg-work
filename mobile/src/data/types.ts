export type Format = 'remote' | 'hybrid' | 'office';
export type Level = 'junior' | 'middle' | 'senior' | 'lead';
export type Status = 'sent' | 'viewed' | 'interview' | 'rejected';

export type Company = {
  id: string;
  name: string;
  field: string;
  city: string;
  people: string;
  founded: string;
  about: string;
  color: string;
  mark: number;
};

export type Vacancy = {
  id: string;
  companyId: string;
  title: string;
  /** Вилка в тысячах тенге */
  from: number;
  to: number;
  city: string;
  format: Format;
  level: Level;
  stack: string[];
  about: string;
  tasks: string[];
  needs: string[];
  postedAt: number;
};

export type Application = { vacancyId: string; status: Status; at: number };

export type Experience = { id: string; role: string; company: string; period: string; details: string };

export type Resume = {
  name: string;
  position: string;
  city: string;
  salary: string;
  contact: string;
  about: string;
  skills: string[];
  experience: Experience[];
  education: string;
};

export type OwnCompany = { name: string; city: string };
