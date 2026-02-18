'use client';

import { useAuth } from '@/hooks/useAuth';
import DashboardStats from '@/app/components/DashboardStats';
import ClubsTable from '@/app/components/ClubsTable';
import Link from 'next/link';

export default function DeanDashboard() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['DEAN_SW'],
  });

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-700 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6 px-4 py-3 bg-linear-to-r from-blue-700 to-indigo-800 text-white rounded-lg shadow">
        <div>
          <h1 className="text-2xl font-bold">Dean Student Welfare</h1>
        </div>
        <button
          onClick={logout}
          className="px-4 py-2 bg-white text-blue-700 rounded-md hover:bg-gray-100 transition-colors font-medium"
        >
          Logout
        </button>
      </div>

      <DashboardStats />

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Clubs Budget Management</h2>
            <p className="text-sm text-gray-600 mt-1">
              View and edit club budgets. Click &quot;Edit Budget&quot; to modify allocations.
            </p>
          </div>
        </div>
        <ClubsTable canEdit={true} />
      </div>

      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mt-6">
        <div className="flex">
          <div className="shrink-0">
            <svg
              className="h-5 w-5 text-blue-500"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm text-blue-700 font-medium">Budget Management Authority</p>
            <p className="mt-1 text-sm text-blue-600">
              As Dean, you have full authority to manage club budgets including sponsor budgets,
              allocated budgets, and spent amounts. All changes are logged in the audit system.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="mt-6">
        <Link
          href="/dashboard/office/dean/profile"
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
