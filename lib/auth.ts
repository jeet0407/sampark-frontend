import { apiFetch } from './api';

export type MeResponse = {
  id: string;
  name: string;
  role: 'SUPER_ADMIN' | 'FACULTY' | 'STUDENT_HEAD';
};

export async function getMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>('/auth/me');
}
