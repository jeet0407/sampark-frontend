'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import Link from 'next/link';
import { useState } from 'react';
import Pagination from '@/app/components/Pagination';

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
    assignedUser: {
      id: string;
      name: string;
      role: string;
    } | null;
  }[];
};

type FilterStatus = 'ALL' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED';

export default function StudentHistory() {
  const { user, isLoading } = useAuth({
    required: true,
    allowedRoles: ['STUDENT_HEAD'],
  });

  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const { data: documents, isLoading: docsLoading } = useQuery({
    queryKey: ['student', 'documents'],
    queryFn: () => apiFetch<Document[]>('/student/documents'),
    enabled: !!user,
  });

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

  // Only show submitted documents (not drafts)
  const submitted = documents?.filter((d) => d.status !== 'DRAFT') ?? [];
  const filtered = submitted.filter((d) =>
    filter === 'ALL' ? true : d.status === filter,
  );
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const inProgressCount = submitted.filter((d) => d.status === 'IN_PROGRESS').length;
  const approvedCount = submitted.filter((d) => d.status === 'APPROVED').length;
  const rejectedCount = submitted.filter((d) => d.status === 'REJECTED').length;

  return (
    <div className="min-h-screen bg-neutral-50 text-black">
      {/* Header */}
      <header className="bg-black text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard/student"
                className="text-neutral-400 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <p className="text-xs tracking-widest uppercase text-neutral-400">Student</p>
                <h1 className="text-xl font-bold">Document History</h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Summary Stats */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-white rounded-xl border border-neutral-200">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Submitted</p>
            <p className="text-2xl font-bold mt-1">{submitted.length}</p>
          </div>
          <div className="p-4 bg-white rounded-xl border border-neutral-200">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">In Progress</p>
            <p className="text-2xl font-bold mt-1">{inProgressCount}</p>
          </div>
          <div className="p-4 bg-white rounded-xl border border-neutral-200">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Approved</p>
            <p className="text-2xl font-bold mt-1">{approvedCount}</p>
          </div>
          <div className="p-4 bg-white rounded-xl border border-neutral-200">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Rejected</p>
            <p className="text-2xl font-bold mt-1">{rejectedCount}</p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          {(['ALL', 'IN_PROGRESS', 'APPROVED', 'REJECTED'] as FilterStatus[]).map((f) => (
            <button
              key={f}
              onClick={() => { setFilter(f); setPage(1); }}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                filter === f
                  ? 'bg-black text-white'
                  : 'bg-white text-neutral-600 border border-neutral-200 hover:border-black'
              }`}
            >
              {f === 'ALL' ? 'All' : f === 'IN_PROGRESS' ? 'In Progress' : f === 'APPROVED' ? 'Approved' : 'Rejected'}
            </button>
          ))}
        </div>

        {/* Documents List */}
        <div className="bg-white rounded-xl border border-neutral-200">
          {docsLoading ? (
            <div className="p-12 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-black border-t-transparent rounded-full mx-auto"></div>
              <p className="mt-3 text-neutral-500 text-sm">Loading history...</p>
            </div>
          ) : paginated.length > 0 ? (
            <div className="divide-y divide-neutral-100">
              {paginated.map((doc) => (
                <div
                  key={doc.id}
                  className="px-6 py-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <DocStatusBadge status={doc.status} />
                        <span className="text-xs text-neutral-400">
                          Step {doc.currentStep} of {doc.steps.length}
                        </span>
                      </div>
                      <h3 className="font-medium text-black truncate">
                        {doc.title}
                      </h3>
                      {/* Show latest feedback if any */}
                      {doc.steps
                        .filter((s) => s.feedback)
                        .slice(-1)
                        .map((s) => (
                          <p key={s.id} className="text-sm text-neutral-400 mt-1 italic">
                            {s.assignedUser?.name}: &ldquo;{s.feedback}&rdquo;
                          </p>
                        ))}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-neutral-400">
                        {new Date(doc.updatedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <Link
                        href={`/dashboard/student/documents/${doc.id}`}
                        className="inline-block mt-2 text-xs font-medium text-neutral-500 hover:text-black underline underline-offset-2 transition-colors"
                      >
                        View document
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <svg className="w-10 h-10 text-neutral-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-neutral-400 text-sm">No documents found</p>
            </div>
          )}
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      </main>
    </div>
  );
}

function DocStatusBadge({ status }: { status: string }) {
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-900 text-white">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
        </svg>
        Approved
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-200 text-neutral-700">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
        Rejected
      </span>
    );
  }
  if (status === 'IN_PROGRESS') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        In Progress
      </span>
    );
  }
  if (status === 'CLOSED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-200 text-neutral-700">
        Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-500">
      {status}
    </span>
  );
}
