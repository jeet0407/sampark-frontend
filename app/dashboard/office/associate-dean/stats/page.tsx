'use client';

import { useAuth } from '@/hooks/useAuth';
import DashboardStats from '@/app/components/DashboardStats';
import ApprovedEventsList from '@/app/components/ApprovedEventsList';

export default function AssociateDeanStatsPage() {
  const { user, isLoading } = useAuth({
    required: true,
    allowedRoles: ['ASSOCIATE_DEAN_SW'],
  });

  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard Statistics</h1>
        <p className="text-sm text-gray-500 mt-1">Overview of clubs, documents, and budgets</p>
      </div>
      <div className="space-y-6">
        <DashboardStats />
        <ApprovedEventsList />
      </div>
    </div>
  );
}
