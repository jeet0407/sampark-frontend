'use client';

import { useAuth } from '@/hooks/useAuth';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import Link from 'next/link';
import { useState } from 'react';
import Pagination from '@/app/components/Pagination';

type InProgressItem = {
  stepId: string;
  stepOrder: number;
  status: 'APPROVED';
  feedback: string | null;
  actedAt: string | null;
  document: {
    id: string;
    title: string;
    status: 'IN_PROGRESS';
    currentStep: number;
    pdfUrl: string;
    createdAt: string;
    activeQueries?: Array<{
      id: string;
      message: string;
      stepOrder: number;
      stepName: string;
      raisedByUserId?: string;
      raisedByName: string;
      raisedByRole: string;
      createdAt: string;
    }>;
    club: {
      id: string;
      name: string;
    };
  };
};

export default function FacultyInProgress() {
  const { user, isLoading } = useAuth({
    required: true,
    allowedRoles: ['FACULTY', 'SUPER_ADMIN'],
  });

  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const { data: documents, isLoading: documentsLoading } = useQuery({
    queryKey: ['faculty', 'in-progress'],
    queryFn: () => apiFetch<InProgressItem[]>('/faculty/documents/in-progress'),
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

  const totalPages = Math.ceil((documents?.length ?? 0) / ITEMS_PER_PAGE);
  const paginated = documents?.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE,
  );

  return (
    <div className="min-h-screen bg-neutral-50 text-black">
      <header className="bg-black text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard/faculty"
                className="text-neutral-400 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <p className="text-xs tracking-widest uppercase text-neutral-400">Faculty</p>
                <h1 className="text-xl font-bold">In Progress Documents</h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-4 bg-white rounded-xl border border-neutral-200">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Still Moving</p>
            <p className="text-2xl font-bold mt-1">{documents?.length ?? 0}</p>
          </div>
          <div className="p-4 bg-white rounded-xl border border-neutral-200">
            <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Your Approved Steps</p>
            <p className="text-2xl font-bold mt-1">{documents?.length ?? 0}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-neutral-200">
          {documentsLoading ? (
            <div className="p-12 text-center">
              <div className="animate-spin h-8 w-8 border-4 border-black border-t-transparent rounded-full mx-auto"></div>
              <p className="mt-3 text-neutral-500 text-sm">Loading documents...</p>
            </div>
          ) : paginated && paginated.length > 0 ? (
            <div className="divide-y divide-neutral-100">
              {paginated.map((item) => (
                <div
                  key={item.stepId}
                  className="px-6 py-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-blue-100 text-blue-700">
                          In Progress
                        </span>
                        <span className="text-xs text-neutral-400">
                          Approved at step {item.stepOrder}
                        </span>
                      </div>
                      <h3 className="font-medium text-black truncate">
                        {item.document.title}
                      </h3>
                      <p className="text-sm text-neutral-500 mt-0.5">
                        {item.document.club.name}
                      </p>
                      {item.document.activeQueries && item.document.activeQueries.length > 0 && (
                        <p className="text-sm text-amber-700 mt-1">
                          Query raised by {item.document.activeQueries[item.document.activeQueries.length - 1]?.raisedByName}
                        </p>
                      )}
                      {item.feedback && (
                        <p className="text-sm text-neutral-400 mt-1 italic">
                          &ldquo;{item.feedback}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      {item.document.activeQueries && item.document.activeQueries.length > 0 && (
                        <span className="inline-flex mb-2 items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                          Query Raised
                        </span>
                      )}
                      <p className="text-xs text-neutral-400">
                        {item.actedAt
                          ? new Date(item.actedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </p>
                      <Link
                        href={`/dashboard/faculty/documents/${item.document.id}`}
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
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
              </svg>
              <p className="text-neutral-400 text-sm">No in-progress documents found</p>
            </div>
          )}
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      </main>
    </div>
  );
}
