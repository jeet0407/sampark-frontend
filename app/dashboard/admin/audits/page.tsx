'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type AuditLog = {
  id: string;
  action: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  documentId: string | null;
  userId: string;
  user: {
    id: string;
    name: string;
    role: string;
  };
  document: {
    id: string;
    title: string;
  } | null;
};

type AuditChange = {
  field: string;
  label: string;
  old: number;
  new: number;
};

const LIMIT = 10;
const STALE_TIME = 1000 * 60 * 1; // 1 minutes
const GC_TIME = 1000 * 60 * 5; // 5 minutes

const ACTION_COLORS: Record<string, string> = {
  // Document lifecycle
  CREATED: 'bg-blue-100 text-blue-700 border-blue-300',
  SUBMITTED: 'bg-purple-100 text-purple-700 border-purple-300',
  APPROVED: 'bg-green-100 text-green-700 border-green-300',
  REJECTED: 'bg-red-100 text-red-700 border-red-300',
  SKIPPED_ON_LEAVE: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  FILLED_FINANCIAL_TABLE: 'bg-indigo-100 text-indigo-700 border-indigo-300',
  // Club lifecycle
  CLUB_CREATED: 'bg-blue-100 text-blue-700 border-blue-300',
  CLUB_ACTIVATED: 'bg-green-100 text-green-700 border-green-300',
  CLUB_DEACTIVATED: 'bg-red-100 text-red-700 border-red-300',
  CLUB_UPDATED: 'bg-orange-100 text-orange-700 border-orange-300',
  // Faculty lifecycle
  FACULTY_CREATED: 'bg-blue-100 text-blue-700 border-blue-300',
  FACULTY_ACTIVATED: 'bg-green-100 text-green-700 border-green-300',
  FACULTY_DEACTIVATED: 'bg-red-100 text-red-700 border-red-300',
  FACULTY_UPDATED: 'bg-orange-100 text-orange-700 border-orange-300',
  FACULTY_LEAVE_SET: 'bg-rose-100 text-rose-700 border-rose-300',
  FACULTY_LEAVE_CLEARED: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  // Auth / Security
  PASSWORD_RESET_REQUESTED: 'bg-amber-100 text-amber-700 border-amber-300',
  PASSWORD_RESET_COMPLETED: 'bg-teal-100 text-teal-700 border-teal-300',
  // Signature lifecycle
  SIGNATURE_UPLOADED: 'bg-cyan-100 text-cyan-700 border-cyan-300',
  SIGNATURE_UPDATED: 'bg-sky-100 text-sky-700 border-sky-300',
};

const ACTION_ICONS: Record<string, string> = {
  // Document lifecycle
  CREATED: '➕',
  SUBMITTED: '📤',
  APPROVED: '✅',
  REJECTED: '❌',
  SKIPPED_ON_LEAVE: '🏖️',
  FILLED_FINANCIAL_TABLE: '💰',
  // Club lifecycle
  CLUB_CREATED: '🏢',
  CLUB_ACTIVATED: '✅',
  CLUB_DEACTIVATED: '❌',
  CLUB_UPDATED: '📝',
  // Faculty lifecycle
  FACULTY_CREATED: '👨‍🏫',
  FACULTY_ACTIVATED: '✅',
  FACULTY_DEACTIVATED: '❌',
  FACULTY_UPDATED: '📝',
  FACULTY_LEAVE_SET: '🗓️',
  FACULTY_LEAVE_CLEARED: '📅',
  // Auth / Security
  PASSWORD_RESET_REQUESTED: '🔑',
  PASSWORD_RESET_COMPLETED: '🔒',
  // Signature lifecycle
  SIGNATURE_UPLOADED: '✍️',
  SIGNATURE_UPDATED: '🖊️',
};

const ROLE_BADGES: Record<string, string> = {
  SUPER_ADMIN: 'bg-purple-100 text-purple-700 border-purple-300',
  FACULTY: 'bg-teal-100 text-teal-700 border-teal-300',
  STUDENT_HEAD: 'bg-orange-100 text-orange-700 border-orange-300',
};

export default function AuditsPage() {
  const qc = useQueryClient();
  const [offset, setOffset] = useState(0);

  // ============ QUERY ============

  const auditsQuery = useQuery({
    queryKey: ['admin-audits', LIMIT, offset],
    queryFn: ({ signal }) =>
      apiFetch<AuditLog[]>(`/admin/audits?limit=${LIMIT}&offset=${offset}`, {
        signal,
      }),
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    placeholderData: (previousData) => previousData,
    refetchOnWindowFocus: false,
  });

  // Prefetch next page
  useEffect(() => {
    if (auditsQuery.data?.length === LIMIT) {
      qc.prefetchQuery({
        queryKey: ['admin-audits', LIMIT, offset + LIMIT],
        queryFn: ({ signal }) =>
          apiFetch<AuditLog[]>(
            `/admin/audits?limit=${LIMIT}&offset=${offset + LIMIT}`,
            { signal },
          ),
        staleTime: STALE_TIME,
      });
    }
  }, [auditsQuery.data, offset, qc]);

  // ============ HANDLERS ============

  const handlePrevious = useCallback(() => {
    if (offset > 0) {
      setOffset((prev) => Math.max(0, prev - LIMIT));
    }
  }, [offset]);

  const handleNext = useCallback(() => {
    if (auditsQuery.data && auditsQuery.data.length === LIMIT) {
      setOffset((prev) => prev + LIMIT);
    }
  }, [auditsQuery.data]);

  const formatDate = useCallback((dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  }, []);

  const formatMeta = useCallback(
    (meta: Record<string, unknown> | null) => {
      if (!meta) return null;

      if (
        typeof meta.facultyName === 'string' &&
        typeof meta.leaveStatus === 'string'
      ) {
        return (
          <div className="space-y-2">
            <div className="text-sm text-gray-900">
              <span className="font-semibold">Faculty:</span> {meta.facultyName}
            </div>
            <div className="text-sm text-gray-900">
              <span className="font-semibold">Status:</span>{' '}
              {meta.leaveStatus === 'ON_LEAVE' ? 'On Leave' : 'Available'}
            </div>
            {typeof meta.skippedSteps === 'number' && (
              <div className="text-sm text-rose-700 font-medium">
                Auto-skipped documents: {meta.skippedSteps}
              </div>
            )}
          </div>
        );
      }

      if (
        typeof meta.reason === 'string' &&
        typeof meta.documentTitle === 'string' &&
        typeof meta.stepOrder === 'number'
      ) {
        return (
          <div className="space-y-2">
            <div className="text-sm text-gray-900">
              <span className="font-semibold">Reason:</span> {meta.reason}
            </div>
            <div className="text-sm text-gray-900">
              <span className="font-semibold">Document:</span>{' '}
              {meta.documentTitle}
            </div>
            <div className="text-sm text-gray-900">
              <span className="font-semibold">Step:</span> {meta.stepOrder}
            </div>
            {typeof meta.nextStep === 'number' && (
              <div className="text-sm text-gray-900">
                <span className="font-semibold">Moved to step:</span>{' '}
                {meta.nextStep}
              </div>
            )}
            {typeof meta.wasFinalStep === 'boolean' && (
              <div className="text-sm text-gray-900">
                <span className="font-semibold">Final step:</span>{' '}
                {meta.wasFinalStep ? 'Yes' : 'No'}
              </div>
            )}
          </div>
        );
      }

      // Special handling for budget updates
      if (
        (meta.updateType === 'BUDGET_ALLOCATION' ||
          meta.updateType === 'BUDGET_EDIT') &&
        Array.isArray(meta.changes)
      ) {
        const changes = meta.changes as AuditChange[];
        const entityName = String(meta.entityName || 'Club');
        const isNewYear = Boolean(meta.isNewAcademicYear);
        const isClerkEdit = meta.updateType === 'BUDGET_EDIT';

        return (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-800">
                🏢 {entityName}
              </span>
              {isClerkEdit && (
                <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-xs font-semibold rounded border border-orange-300">
                  Office Clerk Edit
                </span>
              )}
              {isNewYear && (
                <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs font-semibold rounded border border-purple-300">
                  🎓 New Academic Year
                </span>
              )}
            </div>

            <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
              {changes.map((change, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between text-sm py-1"
                >
                  <span className="text-gray-700 font-medium">
                    {change.label}:
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 line-through">
                      Rs {change.old.toLocaleString('en-IN')}
                    </span>
                    <span className="text-gray-400">→</span>
                    <span className="font-bold text-gray-900">
                      Rs {change.new.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {typeof meta.remark === 'string' && meta.remark.length > 0 && (
              <p className="text-xs text-orange-700 bg-orange-50 px-2 py-1 rounded">
                📝 Remark: {meta.remark}
              </p>
            )}

            {isNewYear && (
              <p className="text-xs text-purple-600 italic bg-purple-50 px-2 py-1 rounded">
                💡 Total spent reset for new academic year. Sponsor budget
                unchanged.
              </p>
            )}
          </div>
        );
      }

      // Default: show all fields as before
      return Object.entries(meta).map(([key, value]) => (
        <div key={key} className="flex gap-2 text-xs">
          <span className="font-medium text-gray-600">{key}:</span>
          <span className="text-gray-800">
            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
          </span>
        </div>
      ));
    },
    [],
  );

  // ============ DERIVED STATE ============

  const isPageLoading = auditsQuery.isLoading;
  const isPageFetching = auditsQuery.isFetching && !auditsQuery.isLoading;
  const currentPage = Math.floor(offset / LIMIT) + 1;
  const hasNextPage = auditsQuery.data?.length === LIMIT;
  const hasPrevPage = offset > 0;

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Audit Logs</h1>
          <p className="text-gray-600">
            View all system activities and changes made by users
          </p>
        </div>

        {/* Audit Logs List */}
        <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 bg-linear-to-r from-gray-50 to-gray-100 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800">
              Activity Log
            </h2>
            <div className="flex items-center gap-3">
              {/* Background fetch indicator */}
              {isPageFetching && (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <svg
                    className="animate-spin h-4 w-4"
                    viewBox="0 0 24 24"
                  >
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
                  Refreshing...
                </div>
              )}
              {/* Manual refresh button */}
              <button
                onClick={() => auditsQuery.refetch()}
                disabled={auditsQuery.isFetching}
                className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ↻ Refresh
              </button>
            </div>
          </div>

          <div className="p-6">
            {isPageLoading && (
              <div className="flex items-center justify-center py-12">
                <svg
                  className="animate-spin h-8 w-8 text-blue-600"
                  viewBox="0 0 24 24"
                >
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

            {auditsQuery.isError && (
              <div className="text-center py-12">
                <p className="text-red-600 font-medium mb-4">
                  ❌ Failed to load audit logs
                </p>
                <button
                  onClick={() => auditsQuery.refetch()}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}

            {auditsQuery.data &&
              auditsQuery.data.length === 0 &&
              offset === 0 && (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">📋</div>
                  <p className="text-gray-500 text-lg">No audit logs found</p>
                  <p className="text-gray-400 text-sm mt-1">
                    Activity logs will appear here
                  </p>
                </div>
              )}

            {auditsQuery.data &&
              auditsQuery.data.length === 0 &&
              offset > 0 && (
                <div className="text-center py-12">
                  <p className="text-gray-500 text-lg">No more audit logs</p>
                  <button
                    onClick={() => setOffset(0)}
                    className="mt-4 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                  >
                    Go to first page
                  </button>
                </div>
              )}

            {auditsQuery.data && auditsQuery.data.length > 0 && (
              <>
                <div className="space-y-3">
                  {auditsQuery.data.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 border border-gray-200 rounded-lg hover:shadow-md hover:border-blue-300 transition-all duration-200 bg-linear-to-r from-white to-gray-50"
                    >
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span
                            className={`px-3 py-1 text-xs font-semibold rounded-full border ${
                              ACTION_COLORS[log.action] ||
                              'bg-gray-100 text-gray-700 border-gray-300'
                            }`}
                          >
                            {ACTION_ICONS[log.action] || '📝'} {log.action}
                          </span>
                          <span
                            className={`px-3 py-1 text-xs font-semibold rounded-full border ${
                              ROLE_BADGES[log.user.role] ||
                              'bg-gray-100 text-gray-700 border-gray-300'
                            }`}
                          >
                            {log.user.role}
                          </span>
                        </div>
                        <span className="text-xs text-gray-500 whitespace-nowrap">
                          🕒 {formatDate(log.createdAt)}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-700">
                            👤 User:
                          </span>
                          <span className="text-sm text-gray-900">
                            {log.user.name}
                          </span>
                        </div>

                        {log.document && (
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-gray-700">
                              📄 Document:
                            </span>
                            <span className="text-sm text-gray-900">
                              {log.document.title}
                            </span>
                          </div>
                        )}

                        {log.meta && (
                          <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                            {formatMeta(log.meta)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                <div className="mt-6 flex items-center justify-center gap-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={handlePrevious}
                    disabled={!hasPrevPage || auditsQuery.isFetching}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
                  >
                    ← Previous
                  </button>
                  <span className="text-sm text-gray-600 px-3 font-medium">
                    Page {currentPage}
                  </span>
                  <button
                    onClick={handleNext}
                    disabled={!hasNextPage || auditsQuery.isFetching}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
                  >
                    Next →
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
