'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import Pagination from '@/app/components/Pagination';

type ApprovedEvent = {
  id: string;
  title: string;
  eventDate: string;
  updatedAt: string;
  club: {
    id: string;
    name: string;
  };
  createdBy: {
    id: string;
    name: string;
  };
};

type ApprovedEventsResponse = {
  events: ApprovedEvent[];
  total: number;
  limit: number;
  offset: number;
};

const LIMIT = 10;

export default function ApprovedEventsList() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const offset = (page - 1) * LIMIT;

  const eventsQuery = useQuery({
    queryKey: ['office', 'approved-events', LIMIT, offset],
    queryFn: () =>
      apiFetch<ApprovedEventsResponse>(
        `/office/dashboard/approved-events?limit=${LIMIT}&offset=${offset}`,
      ),
  });

  useEffect(() => {
    if (eventsQuery.data && offset + LIMIT < eventsQuery.data.total) {
      void queryClient.prefetchQuery({
        queryKey: ['office', 'approved-events', LIMIT, offset + LIMIT],
        queryFn: () =>
          apiFetch<ApprovedEventsResponse>(
            `/office/dashboard/approved-events?limit=${LIMIT}&offset=${offset + LIMIT}`,
          ),
      });
    }
  }, [eventsQuery.data, offset, queryClient]);

  const totalPages = Math.max(
    1,
    Math.ceil((eventsQuery.data?.total || 0) / LIMIT),
  );

  return (
    <div className="overflow-hidden rounded-lg bg-white shadow">
      <div className="border-b border-gray-200 bg-gray-50 px-6 py-4">
        <h2 className="text-lg font-semibold text-gray-900">
          Approved Proposal Events
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Latest approved events from proposal documents only
        </p>
      </div>

      <div className="p-6">
        {eventsQuery.isLoading && (
          <div className="flex items-center justify-center py-10">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
          </div>
        )}

        {eventsQuery.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            Failed to load approved events.
          </div>
        )}

        {eventsQuery.data && eventsQuery.data.events.length === 0 && (
          <div className="py-10 text-center text-gray-500">
            No approved proposal events found.
          </div>
        )}

        {eventsQuery.data && eventsQuery.data.events.length > 0 && (
          <>
            <div className="space-y-4">
              {eventsQuery.data.events.map((event) => (
                <div
                  key={event.id}
                  className="rounded-lg border border-gray-200 bg-gray-50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-gray-900">
                        {event.title}
                      </p>
                      <p className="mt-1 text-sm text-gray-600">
                        Club: {event.club.name}
                      </p>
                      <p className="mt-1 text-sm text-gray-600">
                        Submitted by: {event.createdBy.name}
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-medium text-blue-700">
                        Event Date:{' '}
                        {new Date(event.eventDate).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Approved record updated on{' '}
                        {new Date(event.updatedAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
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
