'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { useState, useEffect } from 'react';

type StudentHead = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  club: {
    id: string;
    name: string;
    isActive: boolean;
  } | null;
};

const LIMIT = 10;
const STALE_TIME = 1000 * 60 * 5; // 5 minutes
const GC_TIME = 1000 * 60 * 10;   // 10 minutes

export default function StudentHeadsPage() {
  const qc = useQueryClient();
  const [offset, setOffset] = useState(0);

  // ============ QUERY ============

  const studentHeadsQuery = useQuery({
    queryKey: ['admin-student-heads', LIMIT, offset],
    queryFn: ({ signal }) =>
      apiFetch<StudentHead[]>(`/admin/student-heads?limit=${LIMIT}&offset=${offset}`, { signal }),
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    placeholderData: (previousData) => previousData,
    refetchOnWindowFocus: false,
  });

  // Prefetch next page
  useEffect(() => {
    if (studentHeadsQuery.data?.length === LIMIT) {
      qc.prefetchQuery({
        queryKey: ['admin-student-heads', LIMIT, offset + LIMIT],
        queryFn: ({ signal }) =>
          apiFetch<StudentHead[]>(`/admin/student-heads?limit=${LIMIT}&offset=${offset + LIMIT}`, { signal }),
        staleTime: STALE_TIME,
      });
    }
  }, [studentHeadsQuery.data, offset, qc]);

  // ============ HANDLERS ============

  const handlePrevious = () => {
    if (offset > 0) {
      setOffset((prev) => Math.max(0, prev - LIMIT));
    }
  };

  const handleNext = () => {
    if (studentHeadsQuery.data && studentHeadsQuery.data.length === LIMIT) {
      setOffset((prev) => prev + LIMIT);
    }
  };

  const formatDate = (dateString: string) => {
    return new Intl.DateTimeFormat('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateString));
  };

  // ============ DERIVED STATE ============

  const isPageLoading = studentHeadsQuery.isLoading;
  const isPageFetching = studentHeadsQuery.isFetching && !studentHeadsQuery.isLoading;
  const currentPage = Math.floor(offset / LIMIT) + 1;
  const hasNextPage = studentHeadsQuery.data?.length === LIMIT;
  const hasPrevPage = offset > 0;

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Student Heads
          </h1>
          <p className="text-gray-600">
            View all student head accounts. Student heads are automatically created when clubs are registered.
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 bg-linear-to-r from-gray-50 to-gray-100 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800">
              All Student Heads
            </h2>
            <div className="flex items-center gap-3">
              {/* Background fetch indicator */}
              {isPageFetching && (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Refreshing...
                </div>
              )}
              {/* Manual refresh button */}
              <button
                onClick={() => studentHeadsQuery.refetch()}
                disabled={studentHeadsQuery.isFetching}
                className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ↻ Refresh
              </button>
            </div>
          </div>

          <div className="p-6">
            {isPageLoading && (
              <div className="flex items-center justify-center py-12">
                <svg className="animate-spin h-8 w-8 text-blue-600" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              </div>
            )}

            {studentHeadsQuery.isError && (
              <div className="text-center py-12">
                <p className="text-red-600 font-medium mb-4">
                  ❌ Failed to load student heads
                </p>
                <button
                  onClick={() => studentHeadsQuery.refetch()}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}

            {studentHeadsQuery.data && studentHeadsQuery.data.length === 0 && offset === 0 && (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">👨‍🎓</div>
                <p className="text-gray-500 text-lg">No student heads yet</p>
                <p className="text-gray-400 text-sm mt-1">
                  Student heads will appear here when clubs are created
                </p>
              </div>
            )}

            {studentHeadsQuery.data && studentHeadsQuery.data.length === 0 && offset > 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No more student heads</p>
                <button
                  onClick={() => setOffset(0)}
                  className="mt-4 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                >
                  Go to first page
                </button>
              </div>
            )}

            {studentHeadsQuery.data && studentHeadsQuery.data.length > 0 && (
              <>
                <div className="grid gap-4">
                  {studentHeadsQuery.data.map((studentHead) => (
                    <div
                      key={studentHead.id}
                      className="group p-5 border border-gray-200 rounded-lg hover:shadow-lg hover:border-blue-300 transition-all duration-200 bg-linear-to-r from-white to-gray-50"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <h3 className="font-semibold text-gray-900 text-lg truncate">
                              {studentHead.name} - Student Head
                            </h3>
                            <span
                              className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${
                                studentHead.isActive
                                  ? 'bg-green-100 text-green-700 border border-green-300'
                                  : 'bg-gray-100 text-gray-600 border border-gray-300'
                              }`}
                            >
                              {studentHead.isActive ? '✓ Active' : '○ Inactive'}
                            </span>
                            {studentHead.club && (
                              <span className="px-3 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-700 border border-blue-300 whitespace-nowrap">
                                🎯 {studentHead.club.name}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm text-gray-600 flex items-center gap-2">
                              <span>📧</span>
                              {studentHead.email}
                            </p>
                            {studentHead.club && (
                              <p className="text-xs text-gray-500 flex items-center gap-2">
                                <span>🏢</span>
                                Club: {studentHead.club.name}
                                {studentHead.club.isActive ? (
                                  <span className="text-green-600">(Active)</span>
                                ) : (
                                  <span className="text-gray-500">(Inactive)</span>
                                )}
                              </p>
                            )}
                            <p className="text-xs text-gray-500">
                              Created: {formatDate(studentHead.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          {!studentHead.club && (
                            <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-yellow-50 text-yellow-700 border border-yellow-300">
                              ⚠ No Club Assigned
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                <div className="mt-6 flex items-center justify-center gap-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={handlePrevious}
                    disabled={!hasPrevPage || studentHeadsQuery.isFetching}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
                  >
                    ← Previous
                  </button>
                  <span className="text-sm text-gray-600 px-3 font-medium">
                    Page {currentPage}
                  </span>
                  <button
                    onClick={handleNext}
                    disabled={!hasNextPage || studentHeadsQuery.isFetching}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
                  >
                    Next →
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">ℹ️</span>
            <div>
              <h3 className="font-semibold text-blue-900 mb-1">
                About Student Heads
              </h3>
              <p className="text-sm text-blue-800">
                Student head accounts are automatically created when you create a new club. Each club has one student head who manages the club&apos;s documents and activities. To manage student head status, activate or deactivate their associated club in the Clubs section.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}