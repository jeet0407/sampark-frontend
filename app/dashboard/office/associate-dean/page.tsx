'use client';

import { useAuth } from '@/hooks/useAuth';
import DashboardStats from '@/app/components/DashboardStats';
import ClubsTable from '@/app/components/ClubsTable';
import Link from 'next/link';

export default function AssociateDeanDashboard() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['ASSOCIATE_DEAN_SW'],
  });

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6 px-4 py-3 bg-purple-600 text-white rounded-lg shadow">
        <div>
          <h1 className="text-2xl font-bold">Associate Dean Student Welfare</h1>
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

      {/* Quick Links */}
      <div className="mt-6">
        <Link
          href="/dashboard/office/associate-dean/profile"
          className="block p-4 bg-white rounded-lg shadow border hover:shadow-md transition-shadow"
        >
          <h3 className="font-semibold text-gray-900">Manage Signature</h3>
          <p className="text-sm text-gray-500 mt-1">
            Upload or update your signature
          </p>
        </Link>
      </div>
    </div>
  );
}
