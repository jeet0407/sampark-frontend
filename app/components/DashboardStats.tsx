'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type DashboardStats = {
  totalClubs: number;
  activeClubs: number;
  totalDocuments: number;
  pendingDocuments: number;
  budgets: {
    totalSponsorBudget: string;
    totalAllocatedBudget: string;
    totalSpent: string;
    totalLockedSponsor: string;
    totalLockedAllocated: string;
  };
};

export default function DashboardStats() {
  const { data, isLoading } = useQuery({
    queryKey: ['office', 'stats'],
    queryFn: () => apiFetch<DashboardStats>('/office/dashboard/stats'),
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg shadow p-6 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
            <div className="h-8 bg-gray-200 rounded w-3/4"></div>
          </div>
        ))}
      </div>
    );
  }

  const stats = data || {
    totalClubs: 0,
    activeClubs: 0,
    totalDocuments: 0,
    pendingDocuments: 0,
    budgets: {
      totalSponsorBudget: '0',
      totalAllocatedBudget: '0',
      totalSpent: '0',
      totalLockedSponsor: '0',
      totalLockedAllocated: '0',
    },
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Total Clubs</p>
            <p className="text-3xl font-bold text-gray-900">{stats.totalClubs}</p>
            <p className="text-xs text-green-600 mt-1">{stats.activeClubs} Active</p>
          </div>
          <div className="p-3 bg-blue-100 rounded-full">
            <svg
              className="w-8 h-8 text-blue-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Documents</p>
            <p className="text-3xl font-bold text-gray-900">{stats.totalDocuments}</p>
            <p className="text-xs text-yellow-600 mt-1">{stats.pendingDocuments} Pending</p>
          </div>
          <div className="p-3 bg-green-100 rounded-full">
            <svg
              className="w-8 h-8 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Total Budget</p>
            <p className="text-2xl font-bold text-gray-900">
              Rs {parseFloat(stats.budgets.totalAllocatedBudget).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-gray-500 mt-1">Allocated</p>
          </div>
          <div className="p-3 bg-purple-100 rounded-full">
            <svg
              className="w-8 h-8 text-purple-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Locked Budget</p>
            <p className="text-2xl font-bold text-amber-700">
              Rs {(parseFloat(stats.budgets.totalLockedSponsor) + parseFloat(stats.budgets.totalLockedAllocated)).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Sponsor: Rs {parseFloat(stats.budgets.totalLockedSponsor).toLocaleString('en-IN')} | Allocated: Rs {parseFloat(stats.budgets.totalLockedAllocated).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-3 bg-amber-100 rounded-full">
            <svg
              className="w-8 h-8 text-amber-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
        </div>
      </div>

    </div>
  );
}
