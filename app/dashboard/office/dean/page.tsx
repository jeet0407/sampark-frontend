'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import DashboardStats from '@/app/components/DashboardStats';
import ClubsTable from '@/app/components/ClubsTable';
import Link from 'next/link';

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  signatureUrl: string | null;
  createdAt: string;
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
    club: { id: string; name: string };
    createdBy: { id: string; name: string };
  };
};

export default function DeanDashboard() {
  const { user, logout, isLoading } = useAuth({
    required: true,
    allowedRoles: ['DEAN_SW'],
  });

  const { data: profile } = useQuery({
    queryKey: ['office', 'profile'],
    queryFn: () => apiFetch<Profile>('/office/profile'),
    enabled: !!user,
  });

  const { data: pendingDocs, isLoading: docsLoading } = useQuery({
    queryKey: ['office', 'pending'],
    queryFn: () => apiFetch<PendingDocument[]>('/office/documents/pending'),
    enabled: !!user,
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
              href="/dashboard/office/dean/profile"
              className="px-4 py-2 bg-yellow-400 text-yellow-900 text-sm font-medium rounded-lg hover:bg-yellow-500 transition-colors whitespace-nowrap ml-4"
            >
              Upload Signature
            </Link>
          </div>
        </div>
      )}

      {/* Pending Documents */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Pending Documents</h2>
          <p className="text-sm text-gray-500">Documents waiting for your approval</p>
        </div>
        {docsLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin h-8 w-8 border-4 border-blue-700 border-t-transparent rounded-full mx-auto"></div>
            <p className="mt-2 text-gray-500">Loading...</p>
          </div>
        ) : pendingDocs && pendingDocs.length > 0 ? (
          <div className="divide-y">
            {pendingDocs.map((item) => (
              <div key={item.stepId || item.document.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900">{item.document.title}</h3>
                    <p className="text-sm text-gray-500">From: {item.document.club.name} • Created by: {item.document.createdBy.name}</p>
                    <p className="text-xs text-gray-400 mt-1">{new Date(item.document.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-medium rounded-full">Step {item.stepOrder}</span>
                    <Link href={`/dashboard/office/dean/documents/${item.document.id}`} className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors">Review</Link>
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
