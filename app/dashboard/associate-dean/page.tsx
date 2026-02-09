'use client';

import { useAuth } from '@/hooks/useAuth';
import DashboardStats from '@/app/components/DashboardStats';
import ClubsTable from '@/app/components/ClubsTable';

export default function AssociateDeanDashboard() {
  const { user, logout } = useAuth({
    required: true,
    allowedRoles: ['ASSOCIATE_DEAN_SW'],
  });

  if (!user) return null;

  return (
    <div>
      <div className="flex justify-between items-center mb-6 px-4 py-3 bg-purple-600 text-white rounded-lg shadow">
        <div>
          <h1 className="text-2xl font-bold">Associate Dean Student Welfare</h1>
          <p className="text-sm opacity-90 mt-1">Welcome, {user.name}</p>
        </div>
        <button
          onClick={logout}
          className="px-4 py-2 bg-white text-purple-600 rounded-md hover:bg-gray-100 transition-colors font-medium"
        >
          Logout
        </button>
      </div>

      <DashboardStats />

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Clubs Overview</h2>
        <p className="text-sm text-gray-600 mb-4">
          Review clubs information and budget status
        </p>
        <ClubsTable canEdit={false} />
      </div>
    </div>
  );
}
