import { apiFetch } from './api';

export type UserRole = 
  | 'SUPER_ADMIN' 
  | 'FACULTY' 
  | 'STUDENT_HEAD' 
  | 'OFFICE_CLERK' 
  | 'CHAIRMAN_F_SW' 
  | 'ASSOCIATE_DEAN_SW' 
  | 'DEAN_SW';

export type MeResponse = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  clubId?: string | null;
  signatureUrl?: string | null;
};

export async function getMe(signal?: AbortSignal): Promise<MeResponse> {
  return apiFetch<MeResponse>('/auth/me', { signal });
}

export async function logout(): Promise<void> {
  await apiFetch('/auth/logout', { method: 'POST' });
}