'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Faculty = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  signatureUrl: string | null;
  createdAt: string;
};

const LIMIT = 10;
const STALE_TIME = 1000 * 60 * 5; // 5 minutes
const GC_TIME = 1000 * 60 * 10;   // 10 minutes

export default function FacultyPage() {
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

  const facultyQuery = useQuery({
    queryKey: ['admin-faculty', LIMIT, offset],
    queryFn: ({ signal }) =>
      apiFetch<Faculty[]>(`/admin/faculty?limit=${LIMIT}&offset=${offset}`, { signal }),
    staleTime: STALE_TIME,
    gcTime: GC_TIME,
    placeholderData: (previousData) => previousData,
    refetchOnWindowFocus: false,
  });

  // Prefetch next page
  useEffect(() => {
    if (facultyQuery.data?.length === LIMIT) {
      qc.prefetchQuery({
        queryKey: ['admin-faculty', LIMIT, offset + LIMIT],
        queryFn: ({ signal }) =>
          apiFetch<Faculty[]>(`/admin/faculty?limit=${LIMIT}&offset=${offset + LIMIT}`, { signal }),
        staleTime: STALE_TIME,
      });
    }
  }, [facultyQuery.data, offset, qc]);

  // ============ MUTATIONS ============

  const createFaculty = useMutation({
    mutationFn: (data: { name: string; email: string; password: string }) =>
      apiFetch<Faculty>('/admin/faculty', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: (newFaculty) => {
      setName('');
      setEmail('');
      setPassword('');
      setErrors({});
      setSuccessMessage(`Faculty "${newFaculty.name}" created successfully!`);
      setOffset(0); // Go to first page to see new faculty
      qc.invalidateQueries({ queryKey: ['admin-faculty'] });
    },
  });

  const toggleFacultyStatus = useMutation({
    mutationFn: ({
      facultyId,
      isActive,
    }: {
      facultyId: string;
      isActive: boolean;
    }) =>
      apiFetch<Faculty>(
        `/admin/faculty/${facultyId}/${isActive ? 'deactivate' : 'activate'}`,
        { method: 'PATCH' }
      ),

    // Optimistic update
    onMutate: async ({ facultyId, isActive }) => {
      // Cancel outgoing refetches
      await qc.cancelQueries({ queryKey: ['admin-faculty', LIMIT, offset] });

      // Snapshot previous value
      const previousFaculty = qc.getQueryData<Faculty[]>(['admin-faculty', LIMIT, offset]);

      // Optimistically update
      qc.setQueryData<Faculty[]>(['admin-faculty', LIMIT, offset], (old) =>
        old?.map((faculty) =>
          faculty.id === facultyId ? { ...faculty, isActive: !isActive } : faculty
        )
      );

      return { previousFaculty };
    },

    // Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousFaculty) {
        qc.setQueryData(['admin-faculty', LIMIT, offset], context.previousFaculty);
      }
    },

    // Always refetch after mutation
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin-faculty'] });
    },
  });

  // ============ HANDLERS ============

  const validateForm = useCallback(() => {
    const newErrors: typeof errors = {};

    if (!name || name.length < 4) {
      newErrors.name = 'Faculty name must be at least 4 characters';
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
  }, [name, email, password]);

  const handleCreateFaculty = () => {
    if (!validateForm()) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to create this faculty account?\n\nName: ${name}\nEmail: ${email}`
    );

    if (confirmed) {
      createFaculty.mutate({ name, email, password });
    }
  };

  const handleToggleStatus = (faculty: Faculty) => {
    const action = faculty.isActive ? 'deactivate' : 'activate';
    if (
      window.confirm(
        `Are you sure you want to ${action} "${faculty.name}"?\n\nThis will ${faculty.isActive ? 'disable' : 'enable'} their login access and document approval privileges.`
      )
    ) {
      toggleFacultyStatus.mutate({
        facultyId: faculty.id,
        isActive: faculty.isActive,
      });
    }
  };

  const formatDate = useCallback((dateString: string) => {
    return new Intl.DateTimeFormat('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateString));
  }, []);

  const handlePrevious = () => {
    if (offset > 0) {
      setOffset((prev) => Math.max(0, prev - LIMIT));
    }
  };

  const handleNext = () => {
    if (facultyQuery.data && facultyQuery.data.length === LIMIT) {
      setOffset((prev) => prev + LIMIT);
    }
  };

  // ============ DERIVED STATE ============

  const isPageLoading = facultyQuery.isLoading;
  const isPageFetching = facultyQuery.isFetching && !facultyQuery.isLoading;
  const currentPage = Math.floor(offset / LIMIT) + 1;
  const hasNextPage = facultyQuery.data?.length === LIMIT;
  const hasPrevPage = offset > 0;

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Faculty Management
          </h1>
          <p className="text-gray-600">
            Create and manage faculty accounts with document approval privileges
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

        {/* Create Faculty Form */}
        <div className="bg-white rounded-xl shadow-md p-6 mb-8 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">
            Create New Faculty Account
          </h2>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-black">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Faculty Name
                </label>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors({ ...errors, name: undefined });
                  }}
                  placeholder="Enter full name"
                  disabled={createFaculty.isPending}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed ${
                    errors.name
                      ? 'border-red-500 bg-red-50'
                      : 'border-gray-300 bg-white'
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
                  Faculty Email (Login)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email)
                      setErrors({ ...errors, email: undefined });
                  }}
                  placeholder="faculty@example.com"
                  disabled={createFaculty.isPending}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed ${
                    errors.email
                      ? 'border-red-500 bg-red-50'
                      : 'border-gray-300 bg-white'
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
              <label className="block text-sm font-medium text-black mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password)
                    setErrors({ ...errors, password: undefined });
                }}
                placeholder="Minimum 8 characters"
                disabled={createFaculty.isPending}
                className={`w-full text-black px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all disabled:bg-gray-100 disabled:cursor-not-allowed ${
                  errors.password
                    ? 'border-red-500 bg-red-50'
                    : 'border-gray-300 bg-white'
                }`}
              />
              {errors.password && (
                <p className="text-red-600 text-sm mt-1.5 flex items-center gap-1">
                  <span>⚠</span> {errors.password}
                </p>
              )}
            </div>

            <button
              onClick={handleCreateFaculty}
              disabled={createFaculty.isPending}
              className="w-full md:w-auto bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm hover:shadow-md"
            >
              {createFaculty.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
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
                  Creating Faculty...
                </span>
              ) : (
                '+ Create Faculty'
              )}
            </button>
          </div>

          {createFaculty.isError && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700 font-medium flex items-center gap-2">
                <span className="text-lg">❌</span>
                {(createFaculty.error as Error).message ||
                  'Failed to create faculty'}
              </p>
            </div>
          )}
        </div>

        {/* Faculty List */}
        <div className="bg-white rounded-xl shadow-md border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 bg-linear-to-r from-gray-50 to-gray-100 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800">
              All Faculty Members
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
                onClick={() => facultyQuery.refetch()}
                disabled={facultyQuery.isFetching}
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

            {facultyQuery.isError && (
              <div className="text-center py-12">
                <p className="text-red-600 font-medium mb-4">
                  ❌ Failed to load faculty members
                </p>
                <button
                  onClick={() => facultyQuery.refetch()}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}

            {facultyQuery.data && facultyQuery.data.length === 0 && offset === 0 && (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">👨‍🏫</div>
                <p className="text-gray-500 text-lg">No faculty members yet</p>
                <p className="text-gray-400 text-sm mt-1">
                  Create your first faculty account above to get started
                </p>
              </div>
            )}

            {facultyQuery.data && facultyQuery.data.length === 0 && offset > 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500 text-lg">No more faculty members</p>
                <button
                  onClick={() => setOffset(0)}
                  className="mt-4 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                >
                  Go to first page
                </button>
              </div>
            )}

            {facultyQuery.data && facultyQuery.data.length > 0 && (
              <>
                <div className="grid gap-4">
                  {facultyQuery.data.map((faculty) => {
                    const isProcessing =
                      toggleFacultyStatus.isPending &&
                      toggleFacultyStatus.variables?.facultyId === faculty.id;

                    return (
                      <div
                        key={faculty.id}
                        className={`group p-5 border border-gray-200 rounded-lg hover:shadow-lg hover:border-blue-300 transition-all duration-200 bg-gradient-to-r from-white to-gray-50 ${
                          isProcessing ? 'opacity-70' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold text-gray-900 text-lg truncate">
                                {faculty.name}
                              </h3>
                              <span
                                className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap transition-colors ${
                                  faculty.isActive
                                    ? 'bg-green-100 text-green-700 border border-green-300'
                                    : 'bg-gray-100 text-gray-600 border border-gray-300'
                                }`}
                              >
                                {faculty.isActive ? '✓ Active' : '○ Inactive'}
                              </span>
                              {faculty.signatureUrl && (
                                <span className="px-3 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-700 border border-blue-300">
                                  ✍️ Signature
                                </span>
                              )}
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm text-gray-600 flex items-center gap-2">
                                <span>📧</span>
                                {faculty.email}
                              </p>
                              <p className="text-xs text-gray-500">
                                Created: {formatDate(faculty.createdAt)}
                              </p>
                            </div>
                          </div>

                          <button
                            onClick={() => handleToggleStatus(faculty)}
                            disabled={isProcessing}
                            className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 ${
                              faculty.isActive
                                ? 'bg-red-50 text-red-700 border border-red-300 hover:bg-red-100 hover:border-red-400'
                                : 'bg-green-50 text-green-700 border border-green-300 hover:bg-green-100 hover:border-green-400'
                            }`}
                          >
                            {isProcessing ? (
                              <span className="flex items-center gap-2">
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
                                Processing...
                              </span>
                            ) : faculty.isActive ? (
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
                    disabled={!hasPrevPage || facultyQuery.isFetching}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
                  >
                    ← Previous
                  </button>
                  <span className="text-sm text-gray-600 px-3 font-medium">
                    Page {currentPage}
                  </span>
                  <button
                    onClick={handleNext}
                    disabled={!hasNextPage || facultyQuery.isFetching}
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