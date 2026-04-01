'use client';

import { useAuth } from '@/hooks/useAuth';
import ClubsTable from '@/app/components/ClubsTable';
import OfficeBudgetEditLogs from '@/app/components/OfficeBudgetEditLogs';

export default function OfficeClerkClubsPage() {
  const { user, isLoading } = useAuth({
    required: true,
    allowedRoles: ['OFFICE_CLERK'],
  });

  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Clubs Information</h1>
        <p className="mt-1 text-sm text-gray-500">
          View all clubs, edit sponsor and spent budgets with remarks, and track budget updates.
        </p>
      </div>
      <div className="space-y-6">
        <ClubsTable editMode="office-clerk" />
        <OfficeBudgetEditLogs />
      </div>
    </div>
  );
}
