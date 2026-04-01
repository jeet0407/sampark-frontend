'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import Pagination from '@/app/components/Pagination';

type AuditChange = { field: string; label: string; old: number; new: number };
type BudgetAuditLog = {
  id: string;
  createdAt: string;
  user: { id: string; name: string; role: string };
  meta: {
    entityName?: string;
    updateType?: string;
    editorRole?: string;
    isNewAcademicYear?: boolean;
    remark?: string;
    changes?: AuditChange[];
  } | null;
};
type BudgetAuditResponse = {
  logs: BudgetAuditLog[];
  total: number;
  limit: number;
  offset: number;
};

const LIMIT = 10;

export default function OfficeBudgetEditLogs() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const offset = (page - 1) * LIMIT;

  const logsQuery = useQuery({
    queryKey: ['office', 'club-budget-audits', LIMIT, offset],
    queryFn: () =>
      apiFetch<BudgetAuditResponse>(
        `/office/budget-audits/clubs?limit=${LIMIT}&offset=${offset}`,
      ),
  });

  useEffect(() => {
    if (logsQuery.data && offset + LIMIT < logsQuery.data.total) {
      void queryClient.prefetchQuery({
        queryKey: ['office', 'club-budget-audits', LIMIT, offset + LIMIT],
        queryFn: () =>
          apiFetch<BudgetAuditResponse>(
            `/office/budget-audits/clubs?limit=${LIMIT}&offset=${offset + LIMIT}`,
          ),
      });
    }
  }, [logsQuery.data, offset, queryClient]);

  const totalPages = Math.max(
    1,
    Math.ceil((logsQuery.data?.total || 0) / LIMIT),
  );

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow">
      <div className="border-b border-gray-200 bg-gray-50 px-6 py-4">
        <h2 className="text-lg font-semibold text-gray-900">Budget Edit Logs</h2>
        <p className="mt-1 text-sm text-gray-500">
          Recent sponsor and allocated spent changes made by office clerk
        </p>
      </div>

      <div className="p-6">
        {logsQuery.isLoading && (
          <div className="flex items-center justify-center py-10">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
          </div>
        )}

        {logsQuery.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            Failed to load budget edit logs.
          </div>
        )}

        {logsQuery.data && logsQuery.data.logs.length === 0 && (
          <div className="py-10 text-center text-gray-500">
            No budget edit logs found.
          </div>
        )}

        {logsQuery.data && logsQuery.data.logs.length > 0 && (
          <>
            <div className="space-y-4">
              {logsQuery.data.logs.map((log) => {
                const changes = Array.isArray(log.meta?.changes)
                  ? log.meta.changes
                  : [];
                return (
                  <div
                    key={log.id}
                    className="rounded-lg border border-gray-200 bg-gray-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {log.meta?.entityName || 'Club Budget Update'}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {log.user.name} ({log.user.role}) on{' '}
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <span
                        className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700"
                      >
                        Clerk Budget Edit
                      </span>
                    </div>

                    <div className="mt-4 space-y-2">
                      {changes.map((change, index) => (
                        <div
                          key={`${log.id}-${index}`}
                          className="flex items-center justify-between rounded bg-white px-3 py-2 text-sm"
                        >
                          <span className="font-medium text-gray-700">
                            {change.label}
                          </span>
                          <span className="text-gray-900">
                            Rs {change.old.toLocaleString('en-IN')} → Rs{' '}
                            {change.new.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>

                    {typeof log.meta?.remark === 'string' && log.meta.remark && (
                      <div className="mt-4 rounded border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-800">
                        <span className="font-medium">Remark:</span>{' '}
                        {log.meta.remark}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
