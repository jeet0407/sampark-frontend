'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import ConfirmModal from '@/app/components/ConfirmModal';
import { consumeDashboardRefreshFlag } from '@/lib/dashboardRefresh';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

type DashboardStats = {
  documents: {
    draft: number;
    inProgress: number;
    approved: number;
    rejected: number;
    total: number;
  };
  budget: {
    sponsor: number;
    allocated: number;
    spent: number;
    lockedSponsor: number;
    lockedAllocated: number;
    sponsorAvailable: number;
    allocatedRemaining: number;
    totalAvailable: number;
  };
};

type Document = {
  id: string;
  title: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  currentStep: number;
  pdfUrl: string;
  createdAt: string;
  updatedAt: string;
  steps: {
    id: string;
    stepOrder: number;
    status: string;
    feedback: string | null;
    actedAt: string | null;
    assignedRole: string;
    assignedUser: {
      id: string;
      name: string;
      role: string;
    } | null;
  }[];
  activeQueries?: Array<{
    id: string;
    message: string;
    stepOrder: number;
    stepName: string;
    raisedByName: string;
    raisedByRole: string;
    createdAt: string;
  }>;
};

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  signatureUrl: string | null;
  createdAt: string;
  club: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  } | null;
};

export default function StudentDashboard() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['STUDENT_HEAD'],
  });
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  
  // Derive toast state from URL params to avoid cascading setState in useEffect
  const showDeletedToast = searchParams.get('deleted') === 'true';

  // Handle side effects when toast is shown
  useEffect(() => {
    if (showDeletedToast) {
      // Invalidate queries to refresh the document list and stats
      queryClient.invalidateQueries({ queryKey: ['student', 'documents'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'stats'] });
      void queryClient.refetchQueries({ queryKey: ['student', 'documents'] });
      void queryClient.refetchQueries({ queryKey: ['student', 'stats'] });
      
      // Clear URL param after a short delay
      const clearParamTimer = setTimeout(() => {
        router.replace('/dashboard/student');
      }, 100);
      
      return () => clearTimeout(clearParamTimer);
    }
  }, [showDeletedToast, router, queryClient]);

  useEffect(() => {
    if (!user || !consumeDashboardRefreshFlag('/dashboard/student')) {
      return;
    }

    queryClient.invalidateQueries({ queryKey: ['student', 'profile'] });
    queryClient.invalidateQueries({ queryKey: ['student', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['student', 'documents'] });
    void queryClient.refetchQueries({ queryKey: ['student', 'profile'] });
    void queryClient.refetchQueries({ queryKey: ['student', 'stats'] });
    void queryClient.refetchQueries({ queryKey: ['student', 'documents'] });
  }, [user, queryClient]);

  // Fetch profile to get name and club info
  const { data: profile } = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: () => apiFetch<Profile>('/student/profile'),
    enabled: !!user,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['student', 'stats'],
    queryFn: () => apiFetch<DashboardStats>('/student/dashboard/stats'),
    enabled: !!user,
  });

  const { data: documents, isLoading: docsLoading } = useQuery({
    queryKey: ['student', 'documents'],
    queryFn: () => apiFetch<Document[]>('/student/documents'),
    enabled: !!user,
  });

  const inProgressDocuments =
    documents?.filter((doc) => doc.status === 'IN_PROGRESS' || doc.status === 'DRAFT') ?? [];

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Use profile name, fallback to user email
  const clubName = profile?.club?.name || 'Your';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Toast Notification */}
      {showDeletedToast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>Document deleted successfully</span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {clubName} Club
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard/student/profile"
                className="px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                Profile
              </Link>
              <button
                onClick={() => setShowLogoutModal(true)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Signature Upload Warning */}
        {profile && !profile.signatureUrl && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <svg className="h-5 w-5 text-yellow-400 mr-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div>
                  <h3 className="text-sm font-medium text-yellow-800">
                    Please upload your signature first
                  </h3>
                  <p className="text-sm text-yellow-700 mt-1">
                    You need to upload your signature before creating documents.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/student/profile"
                className="px-4 py-2 bg-yellow-400 text-yellow-900 text-sm font-medium rounded-lg hover:bg-yellow-500 transition-colors whitespace-nowrap ml-4"
              >
                Upload Signature
              </Link>
            </div>
          </div>
        )}

        {/* Budget Overview */}
        <div className="bg-linear-to-r from-blue-600 to-indigo-600 rounded-xl p-6 text-white mb-8">
          <h2 className="text-lg font-medium opacity-90">Available Budget</h2>
          {statsLoading ? (
            <div className="h-10 w-32 bg-white/20 rounded mt-2 animate-pulse"></div>
          ) : (
            <p className="text-4xl font-bold mt-2">
              Rs {(stats?.budget.totalAvailable || 0).toLocaleString('en-IN')}
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-6">
            <div>
              <p className="text-sm opacity-75">Sponsor</p>
              <p className="font-semibold">
                Rs {(stats?.budget.sponsor || 0).toLocaleString('en-IN')}
              </p>
              {/*as sponsor behaves like wallet*/}
              {/* <p className="text-xs opacity-70 mt-1">
                Available: Rs {(stats?.budget.sponsorAvailable || 0).toLocaleString('en-IN')}
              </p> */} 
            </div>
            <div>
              <p className="text-sm opacity-75">Allocated</p>
              <p className="font-semibold">
                Rs {(stats?.budget.allocated || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-xs opacity-70 mt-1">
                Remaining: Rs {(stats?.budget.allocatedRemaining || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-sm opacity-75">Spent</p>
              <p className="font-semibold">
                Rs {(stats?.budget.spent || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-sm opacity-75">Locked Sponsor</p>
              <p className="font-semibold">
                Rs {(stats?.budget.lockedSponsor || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-sm opacity-75">Locked Allocated</p>
              <p className="font-semibold">
                Rs {(stats?.budget.lockedAllocated || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-sm opacity-75">Total Locked</p>
              <p className="font-semibold">
                Rs {((stats?.budget.lockedSponsor || 0) + (stats?.budget.lockedAllocated || 0)).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>

        {/* Document Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <StatsCard
            title="Total"
            value={stats?.documents.total || 0}
            color="gray"
            loading={statsLoading}
          />
          <StatsCard
            title="Draft"
            value={stats?.documents.draft || 0}
            color="gray"
            loading={statsLoading}
          />
          <StatsCard
            title="In Progress"
            value={stats?.documents.inProgress || 0}
            color="yellow"
            loading={statsLoading}
          />
          <StatsCard
            title="Approved"
            value={stats?.documents.approved || 0}
            color="green"
            loading={statsLoading}
          />
          <StatsCard
            title="Rejected"
            value={stats?.documents.rejected || 0}
            color="red"
            loading={statsLoading}
          />
        </div>

        {/* Recent Documents */}
        <div className="bg-white rounded-xl shadow-sm border">
          <div className="px-6 py-4 border-b flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                In Progress Documents
              </h2>
              <p className="text-sm text-gray-500">
                Track documents currently under review
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/student/history"
                className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                History
              </Link>
              <Link
                href="/dashboard/student/financial"
                className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                Financial Docs
              </Link>
              <Link
                href="/dashboard/student/documents/new"
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                + New Document
              </Link>
            </div>
          </div>

          {docsLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto"></div>
              <p className="mt-2 text-gray-500">Loading...</p>
            </div>
          ) : inProgressDocuments.length > 0 ? (
            <div className="divide-y">
              {inProgressDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="px-6 py-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-gray-900">{doc.title}</h3>
                      <p className="text-sm text-gray-500">
                        Step {doc.currentStep} of {doc.steps.length}
                      </p>
                      {doc.activeQueries && doc.activeQueries.length > 0 && (
                        <p className="text-sm text-amber-700 mt-1">
                          Query raised by {doc.activeQueries[doc.activeQueries.length - 1]?.raisedByName}
                        </p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">
                        Created: {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={doc.status} />
                      {doc.activeQueries && doc.activeQueries.length > 0 && (
                        <span className="px-3 py-1 text-xs font-medium rounded-full bg-amber-100 text-amber-700">
                          Query Raised
                        </span>
                      )}
                      <Link
                        href={`/dashboard/student/documents/${doc.id}`}
                        className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
                      >
                        View
                      </Link>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {doc.activeQueries && doc.activeQueries.length > 0 && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs font-semibold text-amber-800">
                        Latest query
                      </p>
                      <p className="text-sm text-amber-700 mt-1">
                        {doc.activeQueries[doc.activeQueries.length - 1]?.message}
                      </p>
                    </div>
                  )}

                  {doc.steps.length > 0 && (
                    <div className="mt-3">
                      <div className="flex gap-1">
                        {doc.steps.map((step) => (
                          <div
                            key={step.id}
                            className={`h-2 flex-1 rounded-full ${getStepColor(step.status)}`}
                            title={`${getStepAssigneeLabel(step)} - ${step.status}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-gray-500">No documents in progress</p>
              <Link
                href="/dashboard/student/documents/new"
                className="inline-block mt-4 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                Create new document
              </Link>
            </div>
          )}
        </div>
      </main>

      <ConfirmModal
        open={showLogoutModal}
        title="Confirm Logout"
        message="Are you sure you want to log out"
        confirmLabel="Logout"
        isLoading={isLoggingOut}
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}

function StatsCard({
  title,
  value,
  color,
  loading,
}: {
  title: string;
  value: number;
  color: 'gray' | 'yellow' | 'green' | 'red';
  loading: boolean;
}) {
  const colorClasses = {
    gray: 'bg-gray-50 border-gray-200 text-gray-700',
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    red: 'bg-red-50 border-red-200 text-red-700',
  };

  return (
    <div className={`p-4 rounded-xl border ${colorClasses[color]}`}>
      <p className="text-xs font-medium opacity-80">{title}</p>
      {loading ? (
        <div className="h-6 w-10 bg-current opacity-20 rounded mt-1 animate-pulse"></div>
      ) : (
        <p className="text-2xl font-bold mt-1">{value}</p>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const statusStyles = {
    DRAFT: 'bg-gray-100 text-gray-700',
    IN_PROGRESS: 'bg-yellow-100 text-yellow-700',
    APPROVED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700',
    CLOSED: 'bg-gray-200 text-gray-700',
  };

  const style = statusStyles[status as keyof typeof statusStyles] || statusStyles.DRAFT;

  return (
    <span className={`px-3 py-1 text-xs font-medium rounded-full ${style}`}>
      {status.replace('_', ' ')}
    </span>
  );
}

function getStepColor(status: string): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-green-500';
    case 'REJECTED':
      return 'bg-red-500';
    case 'PENDING':
      return 'bg-gray-200';
    case 'SKIPPED_ON_LEAVE':
      return 'bg-yellow-400';
    default:
      return 'bg-gray-200';
  }
}

function getStepAssigneeLabel(step: Document['steps'][number]): string {
  return step.assignedUser?.name || step.assignedRole.replace(/_/g, ' ');
}
