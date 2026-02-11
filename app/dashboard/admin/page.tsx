'use client';

import { useAuth } from '@/hooks/useAuth';

export default function AdminHome() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['SUPER_ADMIN'],
  });

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4 px-4 py-2 bg-amber-400">
        <h1 className="text-2xl font-bold text-black">
          Super Admin Dashboard
        </h1>
        <div className="flex items-center gap-4">
          <button
            onClick={logout}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
      <p className="text-gray-600">
        Manage clubs, faculty, student heads and audit logs.
      </p>
    </div>
  );
}