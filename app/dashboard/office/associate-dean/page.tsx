'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { consumeDashboardRefreshFlag } from '@/lib/dashboardRefresh';
import Link from 'next/link';
import { useEffect } from 'react';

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
    metadata?: {
      eventTitle?: string;
      scheduleDate?: string;
      scheduleDateRaw?: string;
      [key: string]: unknown;
    };
    club: { id: string; name: string };
    createdBy: { id: string; name: string };
  };
};

export default function AssociateDeanDashboard() {
  const { user, isLoading } = useAuth({
    required: true,
    allowedRoles: ['ASSOCIATE_DEAN_SW'],
  });
  const queryClient = useQueryClient();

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

  useEffect(() => {
    if (!user || !consumeDashboardRefreshFlag('/dashboard/office/associate-dean')) {
      return;
    }

    queryClient.invalidateQueries({ queryKey: ['office', 'profile'] });
    queryClient.invalidateQueries({ queryKey: ['office', 'pending'] });
    queryClient.invalidateQueries({ queryKey: ['office', 'stats'] });
  }, [user, queryClient]);

  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">Welcome back{profile ? `, ${profile.name}` : ''}</p>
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
              href="/dashboard/office/associate-dean/profile"
              className="px-4 py-2 bg-yellow-400 text-yellow-900 text-sm font-medium rounded-lg hover:bg-yellow-500 transition-colors whitespace-nowrap ml-4"
            >
              Upload Signature
            </Link>
          </div>
        </div>
      )}

      {/* Upcoming Events Table */}
      {pendingDocs && pendingDocs.length > 0 && (
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="px-6 py-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">Proposed Dates for Events</h2>
            <p className="text-sm text-gray-500">Events from pending documents awaiting your approval</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Club Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Event Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Event Date</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {pendingDocs.map((item) => (
                  <tr key={item.stepId || item.document.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{item.document.club.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{item.document.metadata?.eventTitle || item.document.title}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {item.document.metadata?.scheduleDateRaw
                        ? new Date(item.document.metadata.scheduleDateRaw + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                        : item.document.metadata?.scheduleDate || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pending Documents */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Pending Documents</h2>
          <p className="text-sm text-gray-500">Documents waiting for your approval</p>
        </div>
        {docsLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin h-8 w-8 border-4 border-purple-500 border-t-transparent rounded-full mx-auto"></div>
            <p className="mt-2 text-gray-500">Loading...</p>
          </div>
        ) : pendingDocs && pendingDocs.length > 0 ? (
          <div className="divide-y">
            {pendingDocs.map((item) => (
              <div key={item.stepId || item.document.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900">{item.document.title}</h3>
                    <p className="text-sm text-gray-500">From: {item.document.club.name} &bull; Created by: {item.document.createdBy.name}</p>
                    <p className="text-xs text-gray-400 mt-1">{new Date(item.document.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-medium rounded-full">Step {item.stepOrder}</span>
                    <Link href={`/dashboard/office/associate-dean/documents/${item.document.id}`} className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors">Review</Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center">
            <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-gray-500">No pending documents</p>
            <p className="text-sm text-gray-400 mt-1">All caught up!</p>
          </div>
        )}
      </div>
    </div>
  );
}
