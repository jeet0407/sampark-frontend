'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import Link from 'next/link';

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

export default function FacultyDashboard() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['FACULTY', 'SUPER_ADMIN'],
  });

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

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Use profile name, fallback to user email
  const displayName = profile?.name || user?.name || user?.email || 'User';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Welcome, {displayName}</h1>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard/faculty/profile"
                className="px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                Profile
              </Link>
              <button
                onClick={logout}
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
                    You need to upload your signature before approving documents.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/faculty/profile"
                className="px-4 py-2 bg-yellow-400 text-yellow-900 text-sm font-medium rounded-lg hover:bg-yellow-500 transition-colors whitespace-nowrap ml-4"
              >
                Upload Signature
              </Link>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Pending"
            value={stats?.pending || 0}
            color="yellow"
            loading={statsLoading}
          />
          <StatsCard
            title="Approved"
            value={stats?.approved || 0}
            color="green"
            loading={statsLoading}
          />
          <StatsCard
            title="Rejected"
            value={stats?.rejected || 0}
            color="red"
            loading={statsLoading}
          />
          <StatsCard
            title="Total Reviewed"
            value={stats?.total || 0}
            color="blue"
            loading={statsLoading}
          />
        </div>

        {/* Pending Documents */}
        <div className="bg-white rounded-xl shadow-sm border">
          <div className="px-6 py-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">
              Pending Documents
            </h2>
            <p className="text-sm text-gray-500">
              Documents waiting for your approval
            </p>
          </div>

          {docsLoading ? (
            <div className="p-8 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto"></div>
              <p className="mt-2 text-gray-500">Loading...</p>
            </div>
          ) : pendingDocs && pendingDocs.length > 0 ? (
            <div className="divide-y">
              {pendingDocs.map((item) => (
                <div
                  key={item.stepId}
                  className="px-6 py-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        {item.document.title}
                      </h3>
                      <p className="text-sm text-gray-500">
                        From: {item.document.club.name} • Created by:{' '}
                        {item.document.createdBy.name}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(item.document.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-medium rounded-full">
                        Step {item.stepOrder}
                      </span>
                      <Link
                        href={`/dashboard/faculty/documents/${item.document.id}`}
                        className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-gray-500">No pending documents</p>
            </div>
          )}
        </div>

        {/* Quick Links */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/dashboard/faculty/history"
            className="block p-6 bg-white rounded-xl shadow-sm border hover:shadow-md transition-shadow"
          >
            <h3 className="font-semibold text-gray-900">Document History</h3>
            <p className="text-sm text-gray-500 mt-1">
              View documents you&apos;ve reviewed
            </p>
          </Link>
          <Link
            href="/dashboard/faculty/profile"
            className="block p-6 bg-white rounded-xl shadow-sm border hover:shadow-md transition-shadow"
          >
            <h3 className="font-semibold text-gray-900">Manage Signature</h3>
            <p className="text-sm text-gray-500 mt-1">
              Upload or update your signature
            </p>
          </Link>
        </div>
      </main>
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
  color: 'yellow' | 'green' | 'red' | 'blue';
  loading: boolean;
}) {
  const colorClasses = {
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    red: 'bg-red-50 border-red-200 text-red-700',
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
  };

  return (
    <div className={`p-6 rounded-xl border ${colorClasses[color]}`}>
      <p className="text-sm font-medium opacity-80">{title}</p>
      {loading ? (
        <div className="h-8 w-16 bg-current opacity-20 rounded mt-1 animate-pulse"></div>
      ) : (
        <p className="text-3xl font-bold mt-1">{value}</p>
      )}
    </div>
  );
}