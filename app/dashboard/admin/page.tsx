'use client';

import { useAuth } from '@/hooks/useAuth';

export default function AdminHome() {
  const { user, logout } = useAuth({
    required: true,
    allowedRoles: ['SUPER_ADMIN'],
  });

  return (
    <div>
      <div className="flex justify-between items-center mb-4 px-4 py-2 bg-amber-400">
        <h1 className="text-2xl font-bold text-black">
          Super Admin Dashboard
        </h1>
        <div className="flex items-center gap-4">
          {user && (
            <span className="text-sm text-black">
              Welcome, {user.name || user.email}
            </span>
          )}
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