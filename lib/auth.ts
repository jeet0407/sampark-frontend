import { apiFetch } from './api';

export type MeResponse = {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'FACULTY' | 'STUDENT_HEAD';
  clubId?: string | null;
  signatureUrl?: string | null;
};

export async function getMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>('/auth/me');
}
