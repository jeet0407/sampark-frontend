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
  existingFinancial: {
    id: string;
    status: string;
    title: string;
    createdAt: string;
  } | null;
  canCreateFinancial: boolean;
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
          {proposalsQuery.data.map((proposal) => (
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
                </div>

                {proposal.canCreateFinancial ? (
                  <Link
                    href={`/dashboard/student/financial/new?proposal=${proposal.id}`}
                    className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Create Financial Approval
                  </Link>
                ) : (
                  <Link
                    href={`/dashboard/student/documents/${proposal.existingFinancial?.id}`}
                    className="inline-flex items-center justify-center rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Open Existing Financial
                  </Link>
                )}
              </div>

              {proposal.existingFinancial && (
                <p className="mt-4 text-sm text-gray-500">
                  Existing financial document: {proposal.existingFinancial.title} (
                  {proposal.existingFinancial.status})
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
