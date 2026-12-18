export type Format = 'remote' | 'hybrid' | 'office';
export type Level = 'junior' | 'middle' | 'senior' | 'lead';
export type Status = 'sent' | 'viewed' | 'interview' | 'rejected';

export type CompanyBrief = { id: string; name: string; field: string; city: string; color: string; mark: number; logo?: string | null };
export type MyCompany = CompanyBrief & { people: string; founded: string; about: string; logo: string | null; open: number };
export type Company = CompanyBrief & { people: string; founded: string; about: string };

export type VacancyBrief = {
  id: string; title: string; from: number; to: number; city: string; format: Format; level: Level; stack: string[];
  postedAt: number; closed: boolean; company: CompanyBrief;
};
export type Vacancy = VacancyBrief & {
  about: string; tasks: string[]; needs: string[]; mine: boolean;
  application: { id: string; status: Status; at: number } | null; saved: boolean; blocked: string | null;
};
export type VacancyPage = { items: VacancyBrief[]; total: number; histogram: number[] };

export type Experience = { id: string; role: string; company: string; period: string; details: string };
export type LanguageLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'native';
export type Language = { name: string; level: LanguageLevel };
export type Certificate = { id: string; title: string; issuer: string; year: string; file: string | null };
export type Resume = {
  name: string; position: string; city: string; salary: string; contact: string; about: string; skills: string[];
  experience: Experience[]; education: string; languages?: Language[]; certificates?: Certificate[];
};
export type MyApplication = { id: string; status: Status; at: number; vacancy: VacancyBrief; invited: boolean; unread: number };
export type MyVacancy = VacancyBrief & { applications: number; fresh: number; unread: number; views: number };
export type Applicant = { id: string; status: Status; at: number; resume: Resume; invited: boolean; unread: number; letter: string; avatar: string | null; verified: Verified[]; telegram: string | null };
export type Message = { id: string; body: string; mine: boolean; at: number };
export type Slot = { id: string; startsAt: number; minutes: number; place: string; chosen: boolean };
export type Thread = {
  id: string; status: Status; at: number; invited: boolean; resume: Resume; avatar: string | null; telegram: string | null; role: 'seeker' | 'employer';
  vacancy: VacancyBrief; messages: Message[]; slots: Slot[];
};
export type TemplateKind = 'interview' | 'reject' | 'message';
export type ReplyTemplate = { id: string; kind: TemplateKind; title: string; body: string };
export type SavedSearch = { id: string; q: string; stack: string[]; min: number; remote: boolean; at: number; fresh: number };
export type Candidate = { id: string; avatar: string | null; name: string; position: string; city: string; salary: string; skills: string[]; languages: Language[]; at: number };
export type Cv = {
  id: string; resume: Resume; avatar: string | null; open: boolean; mine: boolean; at: number; verified: Verified[]; telegram: string | null;
  vacancies: { id: string; title: string; company: string; application: string | null }[];
};
export type MyResume = { resume: Resume | null; open: boolean; shareId: string | null; verified: Verified[]; telegram: string | null };
export type User = { id: string; email: string; avatar: string | null; admin: boolean };

export type ReportItem = {
  kind: 'vacancy' | 'resume' | 'review'; target: string; count: number; at: number; reasons: string[]; comments: string[];
  title: string; subtitle: string; link: string; owner: string | null; ownerEmail: string | null; ownerAdmin: boolean;
};
export type ModerationStats = { users: number; vacancies: number; applications: number; reports: number };

export type CompanyReview = { id: string; rating: number; pros: string; cons: string; reply: string; at: number; mine: boolean };
export type CompanyReviews = { items: CompanyReview[]; count: number; rating: number | null; canReview: boolean; owner: boolean };

export type QuizLevel = 'junior' | 'middle';
export type Verified = { quiz: string; level: QuizLevel; score: number };
export type QuizRules = { questions: number; minutes: number; pass: number; retryDays: number; violations: number };
export type QuizCard = {
  id: string; title: string;
  levels: { level: QuizLevel; passed: number | null; active: string | null; last: { id: string; status: string; score: number } | null; retryAt: number | null }[];
};
export type QuizQuestion = { id: string; text: string; code: string | null; options: string[] };
export type QuizAttempt = {
  id: string; quiz: string; title: string; level: QuizLevel; status: 'active' | 'passed' | 'failed' | 'violated'; violations: number; maxViolations: number;
  deadline?: number; now?: number; answers?: Record<string, number>; questions?: QuizQuestion[];
  score?: number; right?: number; total?: number; pass?: number; retryAt?: number | null;
};
