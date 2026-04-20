'use client';

import { useAuth } from '@/hooks/useAuth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';
import ConfirmModal from '@/app/components/ConfirmModal';
import { consumeDashboardRefreshFlag } from '@/lib/dashboardRefresh';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type DashboardStats = {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
};

type PendingDocument = {
  stepId: string;
  stepOrder: number;
  document: {
    id: string;
    title: string;
    status: string;
    currentStep: number;
    pdfUrl: string;
    createdAt: string;
    club: {
      id: string;
      name: string;
    };
    createdBy: {
      id: string;
      name: string;
    };
  };
};

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  signatureUrl: string | null;
  createdAt: string;
};

type LeaveStatus = {
  isOnLeave: boolean;
};

export default function FacultyDashboard() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['FACULTY', 'SUPER_ADMIN'],
  });
  const queryClient = useQueryClient();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  // Fetch profile to get name
  const { data: profile } = useQuery({
    queryKey: ['faculty', 'profile'],
    queryFn: () => apiFetch<Profile>('/faculty/profile'),
    enabled: !!user,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['faculty', 'stats'],
    queryFn: () => apiFetch<DashboardStats>('/faculty/dashboard/stats'),
    enabled: !!user,
  });

  const { data: pendingDocs, isLoading: docsLoading } = useQuery({
    queryKey: ['faculty', 'pending'],
    queryFn: () => apiFetch<PendingDocument[]>('/faculty/documents/pending'),
    enabled: !!user,
  });

  const { data: leaveStatus, isLoading: leaveLoading } = useQuery({
    queryKey: ['faculty', 'leave'],
    queryFn: () => apiFetch<LeaveStatus>('/faculty/leave'),
    enabled: !!user,
  });

  const setLeaveMutation = useMutation({
    mutationFn: (isOnLeave: boolean) =>
      apiFetch('/faculty/leave', {
        method: 'PATCH',
        body: JSON.stringify({ isOnLeave }),
      }),
    onSuccess: () => {
      setLeaveError(null);
      queryClient.invalidateQueries({ queryKey: ['faculty', 'leave'] });
      queryClient.invalidateQueries({ queryKey: ['faculty', 'pending'] });
      queryClient.invalidateQueries({ queryKey: ['faculty', 'stats'] });
    },
    onError: (error: Error) => {
      setLeaveError(
        error instanceof ApiError ? error.message : 'Failed to update leave.',
      );
    },
  });

  useEffect(() => {
    if (!user || !consumeDashboardRefreshFlag('/dashboard/faculty')) {
      return;
    }

    queryClient.invalidateQueries({ queryKey: ['faculty', 'profile'] });
    queryClient.invalidateQueries({ queryKey: ['faculty', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['faculty', 'pending'] });
    queryClient.invalidateQueries({ queryKey: ['faculty', 'leave'] });
  }, [user, queryClient]);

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
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black mx-auto"></div>
          <p className="mt-4 text-neutral-500">Loading...</p>
        </div>
      </div>
    );
  }

  // Use profile name, fallback to user email
  const displayName = profile?.name || user?.name || user?.email || 'User';

  return (
    <div className="min-h-screen bg-neutral-50 text-black">
      {/* Header */}
      <header className="bg-black text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <p className="text-xs tracking-widest uppercase text-neutral-400">Faculty Dashboard</p>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold">Welcome, {displayName}</h1>
                {leaveStatus?.isOnLeave && (
                  <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                    On Leave
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard/faculty/profile"
                className="px-4 py-2 text-sm text-neutral-300 hover:text-white transition-colors"
              >
                Profile
              </Link>
              <button
                onClick={() => setShowLogoutModal(true)}
                className="px-4 py-2 text-sm bg-white text-black rounded-lg hover:bg-neutral-200 transition-colors font-medium"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className={`mb-6 rounded-xl border p-5 ${
          leaveStatus?.isOnLeave
            ? 'border-red-200 bg-red-50'
            : 'border-neutral-200 bg-white'
        }`}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-black">Faculty Leave</h2>
              <p className={`mt-1 text-sm ${
                leaveStatus?.isOnLeave ? 'text-red-700' : 'text-neutral-500'
              }`}>
                {leaveStatus?.isOnLeave
                  ? 'You are currently marked on leave. Documents that reach you now will be auto-skipped and stamped ON LEAVE in the PDF.'
                  : 'Use the toggle button when you go on leave and again when you become available. You must finish your current pending documents before going on leave.'}
              </p>
              {leaveError && (
                <p className="mt-2 text-sm font-medium text-red-600">
                  {leaveError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <button
                onClick={() =>
                  setLeaveMutation.mutate(!leaveStatus?.isOnLeave)
                }
                disabled={
                  leaveLoading ||
                  setLeaveMutation.isPending
                }
                className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {setLeaveMutation.isPending
                  ? 'Saving...'
                  : leaveStatus?.isOnLeave
                    ? 'Mark Available'
                    : 'Set On Leave'}
              </button>
            </div>
          </div>
        </div>

        {/* Signature Upload Warning */}
        {profile && !profile.signatureUrl && (
          <div className="bg-neutral-100 border border-neutral-300 p-4 mb-6 rounded-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <svg className="h-5 w-5 text-neutral-500 mr-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <h3 className="text-sm font-semibold text-black">
                    Signature required
                  </h3>
                  <p className="text-sm text-neutral-500 mt-0.5">
                    Upload your signature before approving documents.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/faculty/profile"
                className="px-4 py-2 bg-black text-white text-sm font-medium rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap ml-4"
              >
                Upload Signature
              </Link>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatsCard
            title="Pending"
            value={stats?.pending || 0}
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            loading={statsLoading}
          />
          <StatsCard
            title="Approved"
            value={stats?.approved || 0}
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            loading={statsLoading}
          />
          <StatsCard
            title="Rejected"
            value={stats?.rejected || 0}
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
            loading={statsLoading}
          />
          <StatsCard
            title="Total Reviewed"
            value={stats?.total || 0}
            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
            loading={statsLoading}
          />
        </div>

        {/* Pending Documents */}
        <div className="bg-white rounded-xl border border-neutral-200">
          <div className="px-6 py-4 border-b border-neutral-200">
            <h2 className="text-lg font-semibold text-black">
              Pending Documents
            </h2>
            <p className="text-sm text-neutral-500">
              Documents waiting for your approval
            </p>
          </div>

          {docsLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-black border-t-transparent rounded-full mx-auto"></div>
              <p className="mt-2 text-neutral-500">Loading...</p>
            </div>
          ) : pendingDocs && pendingDocs.length > 0 ? (
            <div className="divide-y divide-neutral-100">
              {pendingDocs.map((item) => (
                <div
                  key={item.stepId}
                  className="px-6 py-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <h3 className="font-medium text-black truncate">
                        {item.document.title}
                      </h3>
                      <p className="text-sm text-neutral-500">
                        {item.document.club.name} &middot; {item.document.createdBy.name}
                      </p>
                      <p className="text-xs text-neutral-400 mt-1">
                        {new Date(item.document.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <span className="px-3 py-1 bg-neutral-100 text-neutral-600 text-xs font-medium rounded-full">
                        Step {item.stepOrder}
                      </span>
                      <Link
                        href={`/dashboard/faculty/documents/${item.document.id}`}
                        className="px-4 py-2 bg-black text-white text-sm font-medium rounded-lg hover:bg-neutral-800 transition-colors"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <svg className="w-10 h-10 text-neutral-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              <p className="text-neutral-400 text-sm">No pending documents</p>
            </div>
          )}
        </div>

        {/* Quick Links */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/dashboard/faculty/history"
            className="group flex items-center gap-4 p-5 bg-white rounded-xl border border-neutral-200 hover:border-black transition-all"
          >
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-neutral-100 group-hover:bg-black group-hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </span>
            <div>
              <h3 className="font-semibold text-black">Document History</h3>
              <p className="text-sm text-neutral-500">
                View documents you&apos;ve reviewed
              </p>
            </div>
            <svg className="ml-auto w-5 h-5 text-neutral-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
          </Link>
          <Link
            href="/dashboard/faculty/in-progress"
            className="group flex items-center gap-4 p-5 bg-white rounded-xl border border-neutral-200 hover:border-black transition-all"
          >
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-neutral-100 group-hover:bg-black group-hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" /></svg>
            </span>
            <div>
              <h3 className="font-semibold text-black">In Progress</h3>
              <p className="text-sm text-neutral-500">
                View documents you approved that are still moving ahead
              </p>
            </div>
            <svg className="ml-auto w-5 h-5 text-neutral-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
          </Link>
          <Link
            href="/dashboard/faculty/profile"
            className="group flex items-center gap-4 p-5 bg-white rounded-xl border border-neutral-200 hover:border-black transition-all"
          >
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-neutral-100 group-hover:bg-black group-hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
            </span>
            <div>
              <h3 className="font-semibold text-black">Manage Signature</h3>
              <p className="text-sm text-neutral-500">
                Upload or update your signature
              </p>
            </div>
            <svg className="ml-auto w-5 h-5 text-neutral-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
          </Link>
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
  icon,
  loading,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  loading: boolean;
}) {
  return (
    <div className="p-5 rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-center gap-2 text-neutral-500 mb-2">
        {icon}
        <p className="text-sm font-medium">{title}</p>
      </div>
      {loading ? (
        <div className="h-8 w-16 bg-neutral-200 rounded animate-pulse"></div>
      ) : (
        <p className="text-3xl font-bold text-black">{value}</p>
      )}
    </div>
  );
}
