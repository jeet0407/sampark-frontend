'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import SignatureManager from '@/app/components/SignatureManager';

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  signatureUrl: string | null;
  createdAt: string;
  club: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  } | null;
};

export default function StudentProfilePage() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['STUDENT_HEAD'],
  });

  const { data: profile, isLoading: profileLoading } = useQuery<Profile>({
    queryKey: ['student-profile'],
    queryFn: () => apiFetch<Profile>('/student/profile'),
    enabled: !!user,
  });

  if (isLoading || profileLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin h-12 w-12 border-4 border-blue-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
              <p className="text-sm text-gray-500 mt-1">
                Manage your profile and signature
              </p>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] lg:items-start">
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Profile Information
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">Name</label>
                <p className="text-gray-900">{profile?.name}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Email</label>
                <p className="text-gray-900">{profile?.email}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Role</label>
                <p className="text-gray-900">{profile?.role}</p>
              </div>
              {profile?.club && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Club</label>
                  <p className="text-gray-900">{profile.club.name}</p>
                </div>
              )}
            </div>
          </div>

          <SignatureManager 
            endpoint="/student/signature"
            queryKey={['student-signature']}
            invalidateOnSuccess={[['student-profile'], ['student', 'profile']]}
            useModalForExistingSignature
          />
        </div>
      </main>
    </div>
  );
}
