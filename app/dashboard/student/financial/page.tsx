'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

interface EligibleProposal {
  id: string;
  title: string;
  eventDate: string;
  submittedAt: string | null;
  documentNumber: string;
  chapterCode: string;
  eventTitle: string;
  estimatedCost: number;
  deadline: {
    state: 'RUNNING' | 'PAUSED' | 'EXPIRED' | 'COMPLETED';
    deadlineAt: string | null;
    extendedDeadlineAt: string | null;
    isDeadlineExtended: boolean;
    isExpired: boolean;
    isPaused: boolean;
    daysLeft: number;
    remainingMs: number;
  };
  clubIsActive: boolean;
  existingFinancial: {
    id: string;
    status: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    clubIsActive: boolean;
    deadline: {
      state: 'RUNNING' | 'PAUSED' | 'EXPIRED' | 'COMPLETED';
      deadlineAt: string | null;
      extendedDeadlineAt: string | null;
      isDeadlineExtended: boolean;
      isExpired: boolean;
      isPaused: boolean;
      daysLeft: number;
      remainingMs: number;
    } | null;
  } | null;
  canCreateFinancial: boolean;
  canRetryFinancial: boolean;
}

const statusTone: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  APPROVED: 'bg-emerald-100 text-emerald-700',
  REJECTED: 'bg-rose-100 text-rose-700',
  CLOSED: 'bg-gray-200 text-gray-700',
};

function getCountdownLabel(proposal: EligibleProposal) {
  const deadline = proposal.existingFinancial?.deadline || proposal.deadline;

  if (proposal.existingFinancial?.status === 'CLOSED') {
    return 'Deadline expired. Workflow closed permanently.';
  }

  if (!proposal.clubIsActive && deadline.isExpired) {
    return 'Deadline expired. Club deactivated automatically.';
  }

  if (deadline.state === 'PAUSED') {
    return `${deadline.daysLeft} day${deadline.daysLeft === 1 ? '' : 's'} left. Countdown paused while under review.`;
  }

  if (deadline.state === 'COMPLETED') {
    return 'Financial approval completed.';
  }

  if (deadline.state === 'EXPIRED') {
    return 'Deadline expired. Submission window closed.';
  }

  return `${deadline.daysLeft} day${deadline.daysLeft === 1 ? '' : 's'} left to submit.`;
}

export default function StudentFinancialPage() {
  useAuth({ required: true, allowedRoles: ['STUDENT_HEAD'] });

  const proposalsQuery = useQuery({
    queryKey: ['student-financial-proposals'],
    queryFn: () => apiFetch<EligibleProposal[]>('/student/financial/proposals'),
  });

  return (
    <div className="max-w-6xl mx-auto p-6 text-black">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Financial Approval Documents</h1>
          <p className="mt-2 text-gray-600">
            Create financial approvals only for approved proposals whose event date has already passed.
          </p>
        </div>
        <Link
          href="/dashboard/student"
          className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
        >
          Back to Dashboard
        </Link>
      </div>

      {proposalsQuery.isLoading && (
        <div className="rounded-xl border bg-white p-10 text-center text-gray-600">
          Loading eligible proposals...
        </div>
      )}

      {proposalsQuery.isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
          Failed to load approved proposals for financial document creation.
        </div>
      )}

      {proposalsQuery.data && proposalsQuery.data.length === 0 && (
        <div className="rounded-xl border bg-white p-10 text-center">
          <p className="text-lg font-medium text-gray-900">
            No approved proposals are eligible yet.
          </p>
          <p className="mt-2 text-sm text-gray-600">
            Financial approval becomes available only after the event date has passed.
          </p>
        </div>
      )}

      {proposalsQuery.data && proposalsQuery.data.length > 0 && (
        <div className="grid gap-4">
          {proposalsQuery.data.map((proposal) => {
            const activeDeadline =
              proposal.existingFinancial?.deadline || proposal.deadline;

            return (
              <div
                key={proposal.id}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                      {proposal.documentNumber || 'Proposal'}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-gray-900">
                      {proposal.eventTitle || proposal.title}
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-600">
                      <span>
                        Event Date:{' '}
                        {new Date(proposal.eventDate).toLocaleDateString('en-IN')}
                      </span>
                      <span>
                        Budget Head: {proposal.chapterCode || 'Not available'}
                      </span>
                      <span>
                        Estimated Cost: Rs{' '}
                        {proposal.estimatedCost.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {proposal.existingFinancial && (
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            statusTone[proposal.existingFinancial.status] ||
                            'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {proposal.existingFinancial.status}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          activeDeadline.state === 'EXPIRED'
                            ? 'bg-rose-100 text-rose-700'
                            : activeDeadline.state === 'PAUSED'
                              ? 'bg-amber-100 text-amber-700'
                              : activeDeadline.state === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {getCountdownLabel(proposal)}
                      </span>
                    </div>
                  </div>

                  {proposal.canCreateFinancial ? (
                    <Link
                      href={`/dashboard/student/financial/new?proposal=${proposal.id}`}
                      className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Create Financial Approval
                    </Link>
                  ) : proposal.canRetryFinancial ? (
                    <Link
                      href={`/dashboard/student/financial/new?edit=${proposal.existingFinancial?.id}`}
                      className="inline-flex items-center justify-center rounded-lg bg-amber-500 px-5 py-3 text-sm font-medium text-white hover:bg-amber-600"
                    >
                      Rework Rejected Financial
                    </Link>
                  ) : proposal.existingFinancial &&
                    proposal.existingFinancial.status !== 'CLOSED' ? (
                    <Link
                      href={`/dashboard/student/documents/${proposal.existingFinancial.id}`}
                      className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Open Existing Financial
                    </Link>
                  ) : (
                    <span className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700">
                      {proposal.existingFinancial?.status === 'CLOSED'
                        ? 'Workflow closed permanently'
                        : 'Submission window closed'}
                    </span>
                  )}
                </div>

                {proposal.existingFinancial && (
                  <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                    <p>
                      Existing financial document: {proposal.existingFinancial.title}
                    </p>
                    {proposal.existingFinancial.status === 'CLOSED' && (
                      <p className="mt-1 text-red-700">
                        This workflow hit the 30 day limit, was closed, and cannot be reopened.
                      </p>
                    )}
                    {proposal.existingFinancial.deadline?.deadlineAt && (
                      <p className="mt-1">
                        Current deadline:{' '}
                        {new Date(
                          proposal.existingFinancial.deadline.deadlineAt,
                        ).toLocaleString('en-IN')}
                      </p>
                    )}
                    {proposal.existingFinancial.deadline?.isDeadlineExtended && (
                      <p className="mt-1 text-amber-700">
                        One-time 5 day extension has been applied for this document.
                      </p>
                    )}
                  </div>
                )}
                {!proposal.existingFinancial && proposal.deadline.deadlineAt && (
                  <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                    <p>Financial approval countdown started from the event date.</p>
                    <p className="mt-1">
                      Current deadline:{' '}
                      {new Date(proposal.deadline.deadlineAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
