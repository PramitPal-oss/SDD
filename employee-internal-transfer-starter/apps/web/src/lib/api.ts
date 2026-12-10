import { apiClient } from './apiClient';

/** The plain message the API sent, or a fallback. Used under every action button. */
export function errMsg(error: unknown): string {
  const data = (error as { response?: { data?: { message?: string; errors?: { field?: string; message: string; row?: number }[] } } })?.response?.data;
  if (data?.errors?.length) {
    return [data.message, ...data.errors.slice(0, 8).map((e) => `${e.row ? `Row ${e.row}: ` : ''}${e.field ? `${e.field} — ` : ''}${e.message}`)]
      .filter(Boolean).join('\n');
  }
  return data?.message ?? 'Something went wrong. Please try again.';
}

export const get = async <T,>(url: string, params?: object) => (await apiClient.get<T>(`/v1${url}`, { params })).data;
export const post = async <T,>(url: string, body?: object) => (await apiClient.post<T>(`/v1${url}`, body ?? {})).data;
export const patch = async <T,>(url: string, body: object) => (await apiClient.patch<T>(`/v1${url}`, body)).data;
export const del = async (url: string) => { await apiClient.delete(`/v1${url}`); };

export interface Page<T> { items: T[]; total: number }
export interface Ref { id: string; name: string }

export interface Stage { name: string; state: 'DONE' | 'CURRENT' | 'PENDING' | 'SKIPPED' | 'ENDED' }
export interface Round {
  id: string; seq: number; name: string; scheduledAt: string; mode: 'IN_PERSON' | 'ONLINE';
  venueOrLink: string | null; interviewers: string; notes: string | null;
  result: 'PASSED' | 'FAILED' | 'NO_SHOW' | null; feedback: string | null; cancelled: boolean;
}
export interface Application {
  applicationId: string; status: string; statusLabel: string;
  posting: { id: string; title: string; department: string; location: string; role: string };
  employee: { employeeCode: string; name: string; department: string; location: string; benched: boolean };
  matchPercent: number; experienceMet: boolean; relocation: boolean;
  matchedSkills: Ref[]; missingSkills: Ref[]; appliedAt: string;
  releaseDate: string | null; effectiveDate: string | null; managerComment?: string; shortlistReason?: string; blockedReason: string | null;
  stages?: Stage[]; pendingWith?: { role: string; name: string | null }; ended?: boolean;
  interviewRounds?: Round[];
}
export interface Posting {
  id: string; title: string; department: string; location: string; role: string; openings: number;
  minExperienceYears: number; maxExperienceYears: number | null;
  mustHaveSkills: Ref[]; goodToHaveSkills: Ref[]; description: string; closingDate: string;
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'WITHDRAWN'; closedReason: string | null; needsReassignment: boolean;
  postedBy: { employeeCode: string; name: string }; hiringManager: { employeeCode: string; name: string };
}
export interface Opening {
  id: string; title: string; department: string; location: string; role: string; openings: number;
  closingDate: string; minExperienceYears: number; maxExperienceYears: number | null; description: string;
  matchPercent: number; experienceMet: boolean; relocation: boolean; missingMustHave: number;
  mustHaveSkills: (Ref & { matched: boolean })[]; goodToHaveSkills: (Ref & { matched: boolean })[]; applied: boolean;
}
