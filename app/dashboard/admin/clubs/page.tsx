'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Club = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
};

const LIMIT = 10;
const STALE_TIME = 1000 * 60 * 5; // 5 minutes
const GC_TIME = 1000 * 60 * 10;   // 10 minutes

export default function ClubsPage() {
  const qc = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});

  // Clear success message after 3 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // ============ QUERIES ============

  const clubsQuery = useQuery({
    queryKey: ['admin-clubs', LIMIT, offset],
    queryFn: ({ signal }) =>
      apiFetch<Club[]>(`/admin/clubs?limit=${LIMIT}&offset=${offset}`, { signal }),
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    placeholderData: (previousData) => previousData, // Keep old data while fetching
    refetchOnWindowFocus: false,
  });

  // Prefetch next page
  useEffect(() => {
    if (clubsQuery.data?.length === LIMIT) {
      qc.prefetchQuery({
        queryKey: ['admin-clubs', LIMIT, offset + LIMIT],
        queryFn: ({ signal }) =>
          apiFetch<Club[]>(`/admin/clubs?limit=${LIMIT}&offset=${offset + LIMIT}`, { signal }),
        staleTime: STALE_TIME,
      });
    }
  }, [clubsQuery.data, offset, qc]);

  // ============ MUTATIONS ============

  const createClub = useMutation({
    mutationFn: (data: { name: string; email: string; password: string }) =>
      apiFetch<Club>('/admin/clubs', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: (newClub) => {
      setName('');
      setEmail('');
      setPassword('');
      setErrors({});
      setSuccessMessage(`Club "${newClub.name}" created successfully!`);
      setOffset(0); // Go to first page to see new club
      qc.invalidateQueries({ queryKey: ['admin-clubs'] });
    },
  });

  const toggleClubStatus = useMutation({
    mutationFn: ({ clubId, isActive }: { clubId: string; isActive: boolean }) =>
      apiFetch<Club>(`/admin/clubs/${clubId}/${isActive ? 'deactivate' : 'activate'}`, {
        method: 'PATCH',
      }),

    // Optimistic update
    onMutate: async ({ clubId, isActive }) => {
      // Cancel outgoing refetches
      await qc.cancelQueries({ queryKey: ['admin-clubs', LIMIT, offset] });

      // Snapshot previous value
      const previousClubs = qc.getQueryData<Club[]>(['admin-clubs', LIMIT, offset]);

      // Optimistically update
      qc.setQueryData<Club[]>(['admin-clubs', LIMIT, offset], (old) =>
        old?.map((club) =>
          club.id === clubId ? { ...club, isActive: !isActive } : club
        )
      );

      return { previousClubs };
    },

    // Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousClubs) {
        qc.setQueryData(['admin-clubs', LIMIT, offset], context.previousClubs);
      }
    },

    // Always refetch after mutation
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin-clubs'] });
    },
  });

  // ============ HANDLERS ============

  const handlePrevious = () => {
    if (offset > 0) {
      setOffset((prev) => Math.max(0, prev - LIMIT));
    }
  };

  const handleNext = () => {
    if (clubsQuery.data && clubsQuery.data.length === LIMIT) {
      setOffset((prev) => prev + LIMIT);
    }
  };

  const validateForm = () => {
    const newErrors: typeof errors = {};

    if (!name || name.length < 2) {
      newErrors.name = 'Club name must be at least 2 characters';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreateClub = () => {
    if (!validateForm()) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to create this club?\n\nClub Name: ${name}\nEmail: ${email}\n\nThis will also create a Student Head login account with this email.`
    );

    if (confirmed) {
      createClub.mutate({ name, email, password });
    }
  };

  const handleToggleStatus = (club: Club) => {
    const action = club.isActive ? 'deactivate' : 'activate';
    if (
      window.confirm(
        `Are you sure you want to ${action} "${club.name}"?\n\nThis will ${club.isActive ? 'disable' : 'enable'} login access for this club.`
      )
    ) {
      toggleClubStatus.mutate({
        clubId: club.id,
        isActive: club.isActive,
      });
    }
  };

  // ============ DERIVED STATE ============

  const isPageLoading = clubsQuery.isLoading;
  const isPageFetching = clubsQuery.isFetching && !clubsQuery.isLoading; // Background fetch
  const currentPage = Math.floor(offset / LIMIT) + 1;
  const hasNextPage = clubsQuery.data?.length === LIMIT;
  const hasPrevPage = offset > 0;

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Club Management</h1>
          <p className="text-gray-600">
            Create and manage clubs. Each club gets a Student Head login account automatically.
          </p>
        </div>

        {/* Success Message */}
        {successMessage && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg animate-in fade-in duration-300">
            <p className="text-sm text-green-700 font-medium flex items-center gap-2">
              <span className="text-lg">✅</span>
              {successMessage}
            </p>
          </div>
        )}

        {/* Create Club Form */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Create New Club</h2>

          <div className="space-y-4 text-black">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Club Name
                </label>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors({ ...errors, name: undefined });
                  }}
                  placeholder="Enter club name"
                  disabled={createClub.isPending}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed ${errors.name ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-white'
                    }`}
                />
                {errors.name && (
                  <p className="text-red-600 text-sm mt-1.5 flex items-center gap-1">
                    <span>⚠</span> {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Club Email (Login)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                  placeholder="club@example.com"
                  disabled={createClub.isPending}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed ${errors.email ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-white'
                    }`}
                />
                {errors.email && (
                  <p className="text-red-600 text-sm mt-1.5 flex items-center gap-1">
                    <span>⚠</span> {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Student Head Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors({ ...errors, password: undefined });
                }}
                placeholder="Minimum 8 characters"
                disabled={createClub.isPending}
                className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed ${errors.password ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-white'
                  }`}
              />
              {errors.password && (
                <p className="text-red-600 text-sm mt-1.5 flex items-center gap-1">
                  <span>⚠</span> {errors.password}
                </p>
              )}
            </div>

            <button
              onClick={handleCreateClub}
              disabled={createClub.isPending}
              className="w-full md:w-auto bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm hover:shadow-md"
            >
              {createClub.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Creating Club...
                </span>
              ) : (
                '+ Create Club'
              )}
            </button>
          </div>

          {createClub.isError && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700 font-medium flex items-center gap-2">
                <span className="text-lg">❌</span>
                {(createClub.error as Error).message || 'Failed to create club'}
              </p>
            </div>
          )}
        </div>

        {/* Clubs List */}
        <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 bg-linear-to-r from-gray-50 to-gray-100 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800">All Clubs</h2>
            <button
              onClick={() => clubsQuery.refetch()}
              disabled={clubsQuery.isFetching}
              className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              {clubsQuery.isFetching ? 'Refreshing...' : '↻ Refresh'}
            </button>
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
          </div>

          <div className="p-6">
            {isPageLoading && (
              <div className="flex items-center justify-center py-12">
                <svg className="animate-spin h-8 w-8 text-blue-600" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              </div>
            )}

            {clubsQuery.isError && (
              <div className="text-center py-12">
                <p className="text-red-600 font-medium mb-4">❌ Failed to load clubs</p>
                <button
                  onClick={() => clubsQuery.refetch()}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}

            {clubsQuery.data && clubsQuery.data.length === 0 && offset === 0 && (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">📋</div>
                <p className="text-gray-500 text-lg">No clubs created yet</p>
                <p className="text-gray-400 text-sm mt-1">Create your first club above to get started</p>
              </div>
            )}

            {clubsQuery.data && clubsQuery.data.length === 0 && offset > 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No more clubs</p>
                <button
                  onClick={() => setOffset(0)}
                  className="mt-4 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                >
                  Go to first page
                </button>
              </div>
            )}

            {clubsQuery.data && clubsQuery.data.length > 0 && (
              <>
                <div className="grid gap-4">
                  {clubsQuery.data.map((club) => {
                    const isProcessing = toggleClubStatus.isPending &&
                      toggleClubStatus.variables?.clubId === club.id;

                    return (
                      <div
                        key={club.id}
                        className={`group p-5 border border-gray-200 rounded-lg hover:shadow-lg hover:border-blue-300 transition-all duration-200 bg-linear-to-r from-white to-gray-50 ${isProcessing ? 'opacity-70' : ''
                          }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold text-gray-900 text-lg truncate">
                                {club.name}
                              </h3>
                              <span
                                className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap transition-colors ${club.isActive
                                    ? 'bg-green-100 text-green-700 border border-green-300'
                                    : 'bg-gray-100 text-gray-600 border border-gray-300'
                                  }`}
                              >
                                {club.isActive ? '✓ Active' : '○ Inactive'}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 flex items-center gap-2">
                              <span>📧</span>
                              {club.email}
                            </p>
                          </div>

                          <button
                            onClick={() => handleToggleStatus(club)}
                            disabled={isProcessing}
                            className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 ${club.isActive
                                ? 'bg-red-50 text-red-700 border border-red-300 hover:bg-red-100 hover:border-red-400'
                                : 'bg-green-50 text-green-700 border border-green-300 hover:bg-green-100 hover:border-green-400'
                              }`}
                          >
                            {isProcessing ? (
                              <span className="flex items-center gap-2">
                                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                Processing...
                              </span>
                            ) : club.isActive ? (
                              'Deactivate'
                            ) : (
                              'Activate'
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                <div className="mt-6 flex items-center justify-center gap-3 pt-4 border-t border-gray-200">
                  <button
                    onClick={handlePrevious}
                    disabled={!hasPrevPage || clubsQuery.isFetching}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
                  >
                    ← Previous
                  </button>
                  <span className="text-sm text-gray-600 px-3 font-medium">
                    Page {currentPage}
                  </span>
                  <button
                    onClick={handleNext}
                    disabled={!hasNextPage || clubsQuery.isFetching}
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