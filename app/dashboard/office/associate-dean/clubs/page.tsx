'use client';

import { useAuth } from '@/hooks/useAuth';
import ClubsTable from '@/app/components/ClubsTable';
import OfficeBudgetEditLogs from '@/app/components/OfficeBudgetEditLogs';

export default function AssociateDeanClubsPage() {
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
        <h1 className="text-2xl font-bold text-gray-900">Clubs Overview</h1>
        <p className="text-sm text-gray-500 mt-1">Review clubs information and budget status</p>
      </div>
      <div className="space-y-6">
        <ClubsTable editMode="none" />
        <OfficeBudgetEditLogs />
      </div>
    </div>
  );
}
