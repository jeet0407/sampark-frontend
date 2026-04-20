'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { markDashboardForRefresh } from '@/lib/dashboardRefresh';
import { formatDateTimeIST } from '@/lib/date';
import type { UserRole } from '@/lib/auth';

interface Document {
  id: string;
  title: string;
  status: string;
  currentStep: number;
  pdfUrl: string;
  createdAt: string;
  updatedAt: string;
  club: {
    id: string;
    name: string;
  };
  createdBy: {
    id: string;
    name: string;
  };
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
  steps: Array<{
    id: string;
    stepOrder: number;
    status: string;
    assignedRole: string;
    assignedUser: {
      id: string;
      name: string;
      role: string;
    } | null;
    feedback: string | null;
    actedAt: string | null;
  }>;
  myStep: {
    stepId: string;
    stepOrder: number;
    status: string;
    isCurrentStep: boolean;
    canAct: boolean;
  } | null;
}

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  signatureUrl: string | null;
  createdAt: string;
};

interface OfficeDocumentReviewProps {
  /** The allowed role for this page */
  allowedRole: UserRole;
  /** Accent color name */
  accentColor: 'blue' | 'indigo' | 'purple' | 'blue-700';
  /** Dashboard path to go back to */
  dashboardPath: string;
  /** Profile path for signature upload */
  profilePath: string;
}

export default function OfficeDocumentReview({
  allowedRole,
  accentColor,
  dashboardPath,
  profilePath,
}: OfficeDocumentReviewProps) {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const documentId = params.id as string;

  const { user } = useAuth({ required: true, allowedRoles: [allowedRole] });
  const [feedback, setFeedback] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showQueryModal, setShowQueryModal] = useState(false);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPdfFrameLoading, setIsPdfFrameLoading] = useState(false);
  const [awaitingLatestPdf, setAwaitingLatestPdf] = useState(false);
  const [trackedPdfUrl, setTrackedPdfUrl] = useState('');
  const [queryMessage, setQueryMessage] = useState('');
  const feedbackCharCount = feedback.replace(/\s/g, '').length;
  const queryCharCount = queryMessage.replace(/\s/g, '').length;

  // Color mapping
  const colorMap = {
    'blue': {
      spinner: 'border-blue-500',
      backLink: 'text-blue-600 hover:text-blue-700',
      primaryBtn: 'bg-blue-600 hover:bg-blue-700',
      primaryBtnDisabled: 'disabled:bg-blue-400',
      actionBorder: 'border-blue-200',
      focusRing: 'focus:ring-blue-500 focus:border-blue-500',
    },
    'indigo': {
      spinner: 'border-indigo-600',
      backLink: 'text-indigo-600 hover:text-indigo-700',
      primaryBtn: 'bg-indigo-600 hover:bg-indigo-700',
      primaryBtnDisabled: 'disabled:bg-indigo-400',
      actionBorder: 'border-indigo-200',
      focusRing: 'focus:ring-indigo-500 focus:border-indigo-500',
    },
    'purple': {
      spinner: 'border-purple-600',
      backLink: 'text-purple-600 hover:text-purple-700',
      primaryBtn: 'bg-purple-600 hover:bg-purple-700',
      primaryBtnDisabled: 'disabled:bg-purple-400',
      actionBorder: 'border-purple-200',
      focusRing: 'focus:ring-purple-500 focus:border-purple-500',
    },
    'blue-700': {
      spinner: 'border-blue-700',
      backLink: 'text-blue-700 hover:text-blue-800',
      primaryBtn: 'bg-blue-700 hover:bg-blue-800',
      primaryBtnDisabled: 'disabled:bg-blue-500',
      actionBorder: 'border-blue-200',
      focusRing: 'focus:ring-blue-500 focus:border-blue-500',
    },
  };

  const colors = colorMap[accentColor];

  // Fetch profile to check signature
  const { data: profile } = useQuery<Profile>({
    queryKey: ['office', 'profile'],
    queryFn: () => apiFetch<Profile>('/office/profile'),
    enabled: !!user,
  });

  // Fetch document data
  const documentQuery = useQuery({
    queryKey: ['office-document', documentId],
    queryFn: ({ signal }) =>
      apiFetch<Document>(`/office/documents/${documentId}`, { signal }),
    enabled: !!documentId,
  });

  // Approve mutation
  const approveMutation = useMutation({
    onMutate: () => {
      setAwaitingLatestPdf(true);
    },
    mutationFn: (payload: { feedback?: string }) =>
      apiFetch(`/office/documents/${documentId}/approve`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Document approved successfully!');
      setFeedback('');
      markDashboardForRefresh(dashboardPath);
      // Optimistically update cached document so Action Panel hides instantly
      queryClient.setQueryData(['office-document', documentId], (old: Document | undefined) =>
        old ? { ...old, myStep: old.myStep ? { ...old.myStep, status: 'APPROVED', canAct: false } : null } : old,
      );
      await queryClient.invalidateQueries({ queryKey: ['office-document', documentId] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'pending'] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'stats'] });
      const latestDocument = await documentQuery.refetch();
      if (!latestDocument.data?.pdfUrl) {
        setAwaitingLatestPdf(false);
      }
    },
    onError: (error: Error) => {
      setAwaitingLatestPdf(false);
      const msg = error instanceof ApiError ? error.message : 'Failed to approve document.';
      if (msg.toLowerCase().includes('signature')) {
        setShowSignatureModal(true);
      } else {
        setErrorMessage(msg);
      }
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    onMutate: () => {
      setAwaitingLatestPdf(true);
    },
    mutationFn: (payload: { feedback: string }) =>
      apiFetch(`/office/documents/${documentId}/reject`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Document rejected.');
      setFeedback('');
      setShowRejectModal(false);
      markDashboardForRefresh(dashboardPath);
      // Optimistically update cached document so Action Panel hides instantly
      queryClient.setQueryData(['office-document', documentId], (old: Document | undefined) =>
        old ? { ...old, myStep: old.myStep ? { ...old.myStep, status: 'REJECTED', canAct: false } : null } : old,
      );
      await queryClient.invalidateQueries({ queryKey: ['office-document', documentId] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'pending'] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'stats'] });
      const latestDocument = await documentQuery.refetch();
      if (!latestDocument.data?.pdfUrl) {
        setAwaitingLatestPdf(false);
      }
    },
    onError: (error: Error) => {
      setAwaitingLatestPdf(false);
      const msg = error instanceof ApiError ? error.message : 'Failed to reject document.';
      setErrorMessage(msg);
    },
  });

  const queryMutation = useMutation({
    mutationFn: (payload: { message: string }) =>
      apiFetch(`/office/documents/${documentId}/query`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Query raised and shared with the student head.');
      setQueryMessage('');
      setShowQueryModal(false);
      markDashboardForRefresh(dashboardPath);
      await queryClient.invalidateQueries({ queryKey: ['office-document', documentId] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'pending'] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'stats'] });
      await documentQuery.refetch();
    },
    onError: (error: Error) => {
      const msg = error instanceof ApiError ? error.message : 'Failed to raise query.';
      setErrorMessage(msg);
    },
  });

  const closeQueryMutation = useMutation({
    mutationFn: (queryId: string) =>
      apiFetch(`/office/documents/${documentId}/queries/${queryId}/close`, {
        method: 'PATCH',
      }),
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Query marked as solved.');
      markDashboardForRefresh(dashboardPath);
      await queryClient.invalidateQueries({ queryKey: ['office-document', documentId] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'pending'] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'in-progress'] });
      await queryClient.invalidateQueries({ queryKey: ['office', 'stats'] });
      await documentQuery.refetch();
    },
    onError: (error: Error) => {
      const msg = error instanceof ApiError ? error.message : 'Failed to close query.';
      setErrorMessage(msg);
    },
  });

  const activePdfUrl = documentQuery.data?.pdfUrl ?? '';

  if (activePdfUrl !== trackedPdfUrl) {
    setTrackedPdfUrl(activePdfUrl);
    setIsPdfFrameLoading(Boolean(activePdfUrl));
  }

  const handleApprove = () => {
    if (!profile?.signatureUrl) {
      setShowSignatureModal(true);
      return;
    }

    if (!confirm('Are you sure you want to approve this document? Your signature will be embedded.')) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    approveMutation.mutate({ feedback: feedback || undefined });
  };

  const handleReject = () => {
    if (feedbackCharCount < 10) {
      setErrorMessage('Rejection feedback must be at least 10 characters.');
      return;
    }

    setErrorMessage(null);
    rejectMutation.mutate({ feedback });
  };

  const handleRaiseQuery = () => {
    if (queryCharCount < 10) {
      setErrorMessage('Query message must be at least 10 characters.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    queryMutation.mutate({ message: queryMessage });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT': return 'bg-gray-100 text-gray-800';
      case 'IN_PROGRESS': return 'bg-blue-100 text-blue-800';
      case 'APPROVED': return 'bg-green-100 text-green-800';
      case 'REJECTED': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (documentQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <svg className={`animate-spin h-8 w-8 ${colors.spinner}`} viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <div className="text-lg text-gray-600">Loading document...</div>
        </div>
      </div>
    );
  }

  if (documentQuery.isError || !documentQuery.data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-lg mb-4 text-gray-700">Document not found</div>
        <button
          onClick={() => router.push(dashboardPath)}
          className={`px-4 py-2 ${colors.primaryBtn} text-white rounded`}
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const document = documentQuery.data;
  const canAct = document.myStep?.canAct ?? false;
  const latestActiveQuery = document.activeQueries?.[document.activeQueries.length - 1] ?? null;
  const hasActiveQuery = !!latestActiveQuery;
  const canManageQuery = (query: NonNullable<Document['activeQueries']>[number]) =>
    query.raisedByUserId === user?.id ||
    (!query.raisedByUserId &&
      query.raisedByRole === user?.role &&
      query.stepOrder === document.myStep?.stepOrder);
  const isProcessing =
    approveMutation.isPending || rejectMutation.isPending || queryMutation.isPending || closeQueryMutation.isPending;

  return (
    <div className="max-w-6xl mx-auto p-6 text-black">
      {/* Processing Overlay — blocks all interaction */}
      {(isProcessing ||
        (awaitingLatestPdf &&
          (documentQuery.isFetching || isPdfFrameLoading))) && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full mx-4 text-center">
            <div className="relative mx-auto w-16 h-16 mb-5">
              <div className="absolute inset-0 rounded-full border-4 border-neutral-200"></div>
              <div className="absolute inset-0 rounded-full border-4 border-black border-t-transparent animate-spin"></div>
            </div>
            <h3 className="text-lg font-semibold text-black mb-2">
              {approveMutation.isPending
                ? 'Approving Document...'
                : rejectMutation.isPending
                  ? 'Rejecting Document...'
                  : queryMutation.isPending
                    ? 'Sending Query...'
                  : 'Loading Latest PDF...'}
            </h3>
            <p className="text-sm text-neutral-500">
              {approveMutation.isPending
                ? 'Embedding signature and generating updated PDF. This may take a moment.'
                : rejectMutation.isPending
                  ? 'Processing rejection. Please wait...'
                  : queryMutation.isPending
                    ? 'Sharing your query with the student head. Please wait...'
                  : 'Please wait while the latest PDF finishes loading.'}
            </p>
            
          </div>
        </div>
      )}

      {/* Signature Required Modal */}
      {showSignatureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-red-600 mb-3">Signature Required</h3>
            <p className="text-gray-700 mb-6">
              You must upload your digital signature from your Profile before approving documents.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowSignatureModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => router.push(profilePath)}
                className={`px-4 py-2 ${colors.primaryBtn} text-white rounded`}
              >
                Go to Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-red-600 mb-3">Reject Document</h3>
            <p className="text-gray-700 mb-4">
              Please provide a reason for rejection (minimum 10 characters).
            </p>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Enter rejection reason..."
              rows={4}
              className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
            />
            <p
              className={`mt-1 text-xs ${
                feedbackCharCount < 10 ? 'text-red-600 font-medium' : 'text-gray-400'
              }`}
            >
              {feedbackCharCount}/10 characters minimum
            </p>
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setFeedback('');
                  setErrorMessage(null);
                }}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={rejectMutation.isPending || feedbackCharCount < 10}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-red-400"
              >
                {rejectMutation.isPending ? 'Rejecting...' : 'Reject Document'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showQueryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-amber-600 mb-3">Raise Query</h3>
            <p className="text-gray-700 mb-4">
              Write a message for the student head. This keeps the document in the approval flow and does not reject it.
            </p>
            <textarea
              value={queryMessage}
              onChange={(e) => setQueryMessage(e.target.value)}
              placeholder="Enter your query..."
              rows={4}
              className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
            />
            <p
              className={`mt-1 text-xs ${
                queryCharCount < 10 ? 'text-red-600 font-medium' : 'text-gray-400'
              }`}
            >
              {queryCharCount}/10 characters minimum
            </p>
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setShowQueryModal(false);
                  setQueryMessage('');
                  setErrorMessage(null);
                }}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleRaiseQuery}
                disabled={queryMutation.isPending || queryCharCount < 10}
                className="px-4 py-2 bg-amber-500 text-white rounded hover:bg-amber-600 disabled:bg-amber-300"
              >
                {queryMutation.isPending ? 'Sending...' : 'Send Query'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start justify-between">
          <p className="text-red-700">{errorMessage}</p>
          <button onClick={() => setErrorMessage(null)} className="text-red-400 hover:text-red-600 ml-4">✕</button>
        </div>
      )}

      {/* Success Banner */}
      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg flex items-start justify-between">
          <p className="text-green-700">{successMessage}</p>
          <button onClick={() => setSuccessMessage(null)} className="text-green-400 hover:text-green-600 ml-4">✕</button>
        </div>
      )}

      {hasActiveQuery && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-amber-900 font-semibold">Open query already raised</p>
              <p className="mt-1 text-sm text-amber-700">
                {latestActiveQuery.raisedByName} asked for clarification.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              Query Open
            </span>
          </div>
          <p className="mt-3 rounded-lg border border-amber-200 bg-white/70 p-3 text-sm text-gray-700">
            {latestActiveQuery.message}
          </p>
          {canManageQuery(latestActiveQuery) && (
            <div className="mt-3 flex justify-end">
              <button
                onClick={() => closeQueryMutation.mutate(latestActiveQuery.id)}
                disabled={closeQueryMutation.isPending}
                className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-blue-300"
              >
                {closeQueryMutation.isPending ? 'Closing...' : 'Mark Solved'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => router.push(dashboardPath)}
          className={`mb-4 ${colors.backLink}`}
        >
          ← Back to Dashboard
        </button>

        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold mb-2">{document.title}</h1>
            <p className="text-gray-600">
              Club: {document.club.name} &bull; Created by: {document.createdBy.name}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`px-4 py-2 rounded-full text-sm font-semibold ${getStatusColor(document.status)}`}>
              {document.status.replace('_', ' ')}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Details & Actions */}
        <div className="lg:col-span-1 space-y-6">
          {/* Document Info */}
          {/* <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Document Information</h2>
            <div className="space-y-3 text-sm">
              <div>
                <span className="font-medium">Created:</span>
                <p className="text-gray-600">{new Date(document.createdAt).toLocaleString()}</p>
              </div>
              <div>
                <span className="font-medium">Last Updated:</span>
                <p className="text-gray-600">{new Date(document.updatedAt).toLocaleString()}</p>
              </div>
              <div>
                <span className="font-medium">Current Step:</span>
                <p className="text-gray-600">Step {document.currentStep} of {document.steps.length}</p>
              </div>
              {document.myStep && (
                <div>
                  <span className="font-medium">Your Step:</span>
                  <p className="text-gray-600">
                    Step {document.myStep.stepOrder} &mdash;{' '}
                    <span className={`font-semibold ${
                      document.myStep.status === 'APPROVED' ? 'text-green-600' :
                      document.myStep.status === 'REJECTED' ? 'text-red-600' :
                      document.myStep.status === 'PENDING' ? 'text-yellow-600' :
                      'text-gray-600'
                    }`}>
                      {document.myStep.status}
                    </span>
                  </p>
                </div>
              )}
            </div>
          </div> */}

          {/* Action Panel */}
          {canAct && (
            <div className={`bg-white p-6 rounded-lg shadow border-2 ${colors.actionBorder}`}>
              <h2 className="text-xl font-semibold mb-4">Review Actions</h2>
              <div className="space-y-4">
                {hasActiveQuery && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-amber-900">
                          Query already sent to student head
                        </p>
                        <p className="mt-1 text-sm text-amber-700">
                          You can approve or reject after clarification, but you cannot raise another query until this one is resolved.
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                        Locked
                      </span>
                    </div>
                  </div>
                )}

                {/* Optional feedback for approval */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Feedback (optional for approval)
                  </label>
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Add feedback or comments..."
                    rows={3}
                    className={`w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 ${colors.focusRing} outline-none`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={handleApprove}
                    disabled={approveMutation.isPending}
                    className="flex-1 px-4 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:bg-green-400 transition-colors"
                  >
                    {approveMutation.isPending ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Approving...
                      </span>
                    ) : (
                      '✓ Approve'
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setShowRejectModal(true);
                      setErrorMessage(null);
                    }}
                    disabled={rejectMutation.isPending}
                    className="flex-1 px-4 py-3 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 disabled:bg-red-400 transition-colors"
                  >
                    ✕ Reject
                  </button>
                  <button
                    onClick={() => {
                      if (hasActiveQuery) return;
                      setShowQueryModal(true);
                      setErrorMessage(null);
                    }}
                    disabled={queryMutation.isPending || hasActiveQuery}
                    className={`flex-1 px-4 py-3 text-white font-medium rounded-lg transition-colors ${
                      hasActiveQuery
                        ? 'bg-amber-200 text-amber-700 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300'
                    }`}
                  >
                    {hasActiveQuery ? 'Query Raised' : '? Raise Query'}
                  </button>
                </div>
                {hasActiveQuery && (
                  <p className="text-xs text-amber-700">
                    Another query cannot be raised while an earlier query on this document is still open.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Status message if already acted */}
          {document.myStep && !canAct && document.myStep.status !== 'PENDING' && (
            <div className={`p-6 rounded-lg shadow border-2 ${
              document.myStep.status === 'APPROVED' ? 'border-green-200 bg-green-50' :
              document.myStep.status === 'REJECTED' ? 'border-red-200 bg-red-50' :
              'border-gray-200 bg-gray-50'
            }`}>
              <p className={`text-sm font-semibold ${
                document.myStep.status === 'APPROVED' ? 'text-green-700' :
                document.myStep.status === 'REJECTED' ? 'text-red-700' :
                'text-gray-700'
              }`}>
                You have already {document.myStep.status.toLowerCase()} this document at step {document.myStep.stepOrder}.
              </p>
            </div>
          )}

          {/* Waiting message if not current step yet */}
          {document.myStep && document.myStep.status === 'PENDING' && !document.myStep.isCurrentStep && (
            <div className="p-6 rounded-lg shadow border-2 border-yellow-200 bg-yellow-50">
              <p className="text-sm font-semibold text-yellow-700">
                Waiting for previous steps to be completed. You are at step {document.myStep.stepOrder}, currently on step {document.currentStep}.
              </p>
            </div>
          )}

          {/* Approval Workflow */}
          {document.steps.length > 0 && (
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-xl font-semibold mb-4">Approval Workflow</h2>
              <div className="space-y-3">
                {(() => {
                  const rejectedIdx = document.steps.findIndex(s => s.status === 'REJECTED');
                  return rejectedIdx >= 0 ? document.steps.slice(0, rejectedIdx + 1) : document.steps;
                })().map((step, index) => (
                  <div key={step.id} className={`flex items-start gap-3 pb-3 border-b last:border-b-0 ${
                    step.stepOrder === document.currentStep ? 'bg-blue-50 -mx-2 px-2 py-2 rounded' : ''
                  }`}>
                    <div className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      step.status === 'APPROVED' ? 'bg-green-500 text-white' :
                      step.status === 'REJECTED' ? 'bg-red-500 text-white' :
                      step.stepOrder === document.currentStep ? 'bg-blue-500 text-white' :
                      'bg-gray-200 text-gray-700'
                    }`}>
                      {step.status === 'APPROVED' ? '✓' :
                       step.status === 'REJECTED' ? '✕' :
                       index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-sm text-gray-900 truncate">
                          {step.assignedUser?.name || step.assignedRole.replace(/_/g, ' ')}
                        </p>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                          step.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                          step.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                          step.status === 'SKIPPED_ON_LEAVE' ? 'bg-yellow-100 text-yellow-700' :
                          step.stepOrder === document.currentStep ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {step.stepOrder === document.currentStep && step.status === 'PENDING'
                            ? 'CURRENT'
                            : step.status === 'SKIPPED_ON_LEAVE' ? 'SKIPPED' : step.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{step.assignedRole.replace(/_/g, ' ')}</p>
                      {step.status === 'SKIPPED_ON_LEAVE' ? (
                        <p className="mt-1 text-sm font-semibold text-red-600">
                          Faculty on Leave
                        </p>
                      ) : step.feedback ? (
                        <p className="mt-1 text-sm text-yellow-600 italic">
                          &ldquo;{step.feedback}&rdquo;
                        </p>
                      ) : null}
                      {step.actedAt && (
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDateTimeIST(step.actedAt)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - PDF Viewer */}
        <div className="lg:col-span-2">
          <div className="bg-white p-4 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Document PDF</h2>
            {document.pdfUrl ? (
              <div className="border rounded" style={{ height: '800px' }}>
                <iframe
                  key={document.pdfUrl}
                  src={document.pdfUrl}
                  className="w-full h-full"
                  title="Document PDF"
                  onLoad={() => {
                    setIsPdfFrameLoading(false);
                    setAwaitingLatestPdf(false);
                  }}
                />
              </div>
            ) : (
              <div className="text-center py-20">
                <div className={`animate-spin h-8 w-8 border-4 ${colors.spinner} border-t-transparent rounded-full mx-auto`}></div>
                <p className="mt-2 text-gray-600">Loading PDF...</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
