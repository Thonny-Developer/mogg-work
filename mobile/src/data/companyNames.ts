import { COMPANIES } from './companies';

export const SEED_COMPANY_NAMES: Record<string, string> = Object.fromEntries(COMPANIES.map((c) => [c.id, c.name]));
