'use client';

import { useAuth } from '@/hooks/useAuth';
import ClubsTable from '@/app/components/ClubsTable';
import OfficeBudgetEditLogs from '@/app/components/OfficeBudgetEditLogs';

export default function DeanClubsPage() {
  const { user, isLoading } = useAuth({
    required: true,
    allowedRoles: ['DEAN_SW'],
  });

  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-700 mx-auto"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Clubs Budget Management</h1>
        <p className="text-sm text-gray-500 mt-1">View and edit club budgets. Click &quot;Edit Budget&quot; to modify allocations.</p>
      </div>
      <div className="space-y-6">
        <ClubsTable editMode="dean" />
        <OfficeBudgetEditLogs />
      </div>
    </div>
  );
}
