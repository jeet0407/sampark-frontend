'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  signatureUrl: string | null;
  createdAt: string;
  club: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  } | null;
};

interface Document {
  id: string;
  title: string;
  type: 'PROPOSAL' | 'FINANCIAL';
  proposalId?: string | null;
  status: string;
  currentStep: number;
  pdfUrl: string;
  createdAt: string;
  updatedAt: string;
  metadata?: {
    documentNumber: string;
    chapterCode: string;
    subject: string;
    scheduleDate: string;
    eventVenue: string;
    eventTitle: string;
    eventCategory: string;
    briefDescription: string;
    objectives: string;
    targetAudience: string;
    expectedParticipants: number;
    judges: string;
    studentSignature: {
      name: string;
      rollNo: string;
      branch: string;
      mobileNo: string;
    };
    financialItems: Array<{ description: string; amount: number }>;
    facultySignatures: Array<{ facultyId: string; designation: string }>;
    officeUse: {
      proposedFromSponsor: number;
      proposedFromAllocated: number;
    };
    needsDirectorSignature: boolean;
  };
  club: {
    id: string;
    name: string;
  };
  proposal?: {
    id: string;
    title: string;
  } | null;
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
}

export default function DocumentDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const documentId = params.id as string;
  
  const { user } = useAuth({ required: true, allowedRoles: ['STUDENT_HEAD'] });
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch profile to check signature
  const { data: profile } = useQuery<Profile>({
    queryKey: ['student-profile'],
    queryFn: () => apiFetch<Profile>('/student/profile'),
    enabled: !!user,
  });

  // Fetch document data
  const documentQuery = useQuery({
    queryKey: ['student-document', documentId],
    queryFn: ({ signal }) => 
      apiFetch<Document>(`/student/documents/${documentId}`, { signal }),
    enabled: !!documentId,
  });

  // Submit document mutation
  const submitMutation = useMutation({
    mutationFn: (payload: { documentId: string; selectedFacultyIds: string[]; needsDirectorSignature: boolean }) =>
      apiFetch(`/student/documents/submit`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setErrorMessage(null);
      alert('Document submitted successfully!');
      queryClient.invalidateQueries({ queryKey: ['student-document', documentId] });
      queryClient.invalidateQueries({ queryKey: ['student-documents'] });
    },
    onError: (error: Error) => {
      console.error('Error submitting document:', error);
      const msg = error instanceof ApiError ? error.message : 'An unexpected error occurred while submitting the document.';
      if (msg.toLowerCase().includes('signature')) {
        setShowSignatureModal(true);
      } else {
        setErrorMessage(msg);
      }
    },
  });

  // Delete document mutation
  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/student/documents/${documentId}`, { method: 'DELETE' }),
    onSuccess: () => {
      // Redirect immediately to prevent API errors on deleted document
      router.push('/dashboard/student?deleted=true');
    },
    onError: (error: Error) => {
      console.error('Error deleting document:', error);
      const msg = error instanceof ApiError ? error.message : 'An unexpected error occurred while deleting the document.';
      setErrorMessage(msg);
    },
  });

  // Fetch PDF blob
  useEffect(() => {
    if (!documentId || !documentQuery.data?.pdfUrl || deleteMutation.isPending) return;
    // PREVIEW documents don't have a PDF
    if (documentQuery.data?.status === 'PREVIEW') return;

    let isCancelled = false;

    const fetchPdf = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/student/documents/${documentId}/pdf`, {
          credentials: 'include',
        });
        
        if (!response.ok) {
          // Don't throw error if document was deleted or not found
          if (response.status === 404 || response.status === 403) {
            console.log('Document not accessible');
            return;
          }
          throw new Error('Failed to fetch PDF');
        }
        
        const blob = await response.blob();
        if (!isCancelled) {
          const objectUrl = URL.createObjectURL(blob);
          setPdfUrl(prevUrl => {
            if (prevUrl && prevUrl.startsWith('blob:')) {
              URL.revokeObjectURL(prevUrl);
            }
            return objectUrl;
          });
        }
      } catch (error) {
        console.error('Error loading PDF:', error);
      }
    };

    fetchPdf();

    return () => {
      isCancelled = true;
      setPdfUrl(prevUrl => {
        if (prevUrl && prevUrl.startsWith('blob:')) {
          URL.revokeObjectURL(prevUrl);
        }
        return '';
      });
    };
  }, [documentId, documentQuery.data?.pdfUrl, documentQuery.data?.status, deleteMutation.isPending]);

  const handleSubmit = async () => {
    const document = documentQuery.data;
    if (!documentId || !document) return;

    // Signature precheck
    if (!profile?.signatureUrl) {
      setShowSignatureModal(true);
      return;
    }

    // Date precheck: proposal documents must still be at least 15 days away
    const rawDate =
      document.type === 'PROPOSAL'
        ? ((document.metadata as Record<string, unknown>)?.scheduleDateRaw as string | undefined)
        : undefined;
    if (rawDate) {
      const eventDate = new Date(rawDate + 'T00:00:00');
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const minDate = new Date(today);
      minDate.setDate(minDate.getDate() + 0); //FIXIT: Change to 15 when testing is done
      if (eventDate < minDate) {
        setErrorMessage(
          'The event date is less than 15 days away. Please edit the document and select a date at least 15 days from today.'
        );
        return;
      }
    }
    
    if (!confirm('Are you sure you want to submit this document? Once submitted, it cannot be edited or deleted.')) {
      return;
    }

    setErrorMessage(null);

    // Extract faculty IDs and needsDirectorSignature from metadata
    const facultyIds = document.metadata?.facultySignatures?.map(f => f.facultyId) || [];
    const needsDirectorSig = document.metadata?.needsDirectorSignature || false;

    if (facultyIds.length === 0) {
      alert('No faculty signatures found. Please edit the document and add faculty signatures.');
      return;
    }

    submitMutation.mutate({
      documentId,
      selectedFacultyIds: facultyIds,
      needsDirectorSignature: needsDirectorSig,
    });
  };

  const handleDelete = async () => {
    if (!documentId) return;
    
    if (!confirm('Are you sure you want to delete this draft document? This action cannot be undone.')) {
      return;
    }
    
    deleteMutation.mutate();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PREVIEW':
        return 'bg-purple-100 text-purple-800';
      case 'DRAFT':
        return 'bg-gray-100 text-gray-800';
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-800';
      case 'APPROVED':
        return 'bg-green-100 text-green-800';
      case 'REJECTED':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  //currently unused, but could be used to color individual steps in the workflow
  // const getStepStatusColor = (status: string) => {
  //   switch (status) {
  //     case 'PENDING':
  //       return 'text-gray-600';
  //     case 'APPROVED':
  //       return 'text-green-600';
  //     case 'REJECTED':
  //       return 'text-red-600';
  //     case 'SKIPPED_ON_LEAVE':
  //       return 'text-yellow-600';
  //     default:
  //       return 'text-gray-600';
  //   }
  // };

  if (documentQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-black">
        <div className="flex flex-col items-center gap-4">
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
          <div className="text-lg text-gray-600">Loading document...</div>
        </div>
      </div>
    );
  }

  if (documentQuery.isError || !documentQuery.data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-lg mb-4">Document not found</div>
        <button
          onClick={() => router.push('/dashboard/student')}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const document = documentQuery.data;

  return (
    <div className="max-w-6xl mx-auto p-6 text-black">
      {/* Submit Loading Overlay */}
      {submitMutation.isPending && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl px-10 py-8 flex flex-col items-center gap-4 max-w-sm w-full mx-4">
            <svg className="animate-spin h-10 w-10 text-blue-600" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="text-lg font-semibold text-neutral-800">Submitting Document...</p>
            <p className="text-sm text-neutral-500">Please wait while your document is being submitted.</p>
          </div>
        </div>
      )}

      {/* Signature Modal */}
      {showSignatureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-red-600 mb-3">Signature Required</h3>
            <p className="text-gray-700 mb-6">
              You must upload your digital signature from your Profile before submitting this document.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowSignatureModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => router.push('/dashboard/student/profile')}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Go to Profile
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

      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => router.push('/dashboard/student')}
          className="mb-4 text-blue-600 hover:text-blue-700"
        >
          ← Back to Dashboard
        </button>
        
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold mb-2">{document.title}</h1>
            <p className="text-gray-600">Club: {document.club.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`px-4 py-2 rounded-full text-sm font-semibold ${getStatusColor(document.status)}`}>
              {document.status}
            </span>
            {document.status === 'PREVIEW' && (
              <>
                <button
                  onClick={() => {
                    router.push(
                      document.type === 'FINANCIAL'
                        ? `/dashboard/student/financial/new?edit=${documentId}`
                        : `/dashboard/student/documents/new?edit=${documentId}`,
                    );
                  }}
                  className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                >
                  Edit
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-red-400"
                >
                  {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
                </button>
              </>
            )}
            {document.status === 'DRAFT' && (
              <>
                <button
                  onClick={() => {
                    // Navigate to edit page with document ID as URL parameter
                    router.push(
                      document.type === 'FINANCIAL'
                        ? `/dashboard/student/financial/new?edit=${documentId}`
                        : `/dashboard/student/documents/new?edit=${documentId}`,
                    );
                  }}
                  className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                >
                  {document.type === 'FINANCIAL' ? 'Edit Financial Draft' : 'Edit Draft'}
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={submitMutation.isPending}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-blue-400"
                >
                  {submitMutation.isPending
                    ? 'Submitting...'
                    : document.type === 'FINANCIAL'
                      ? 'Submit Financial Document'
                      : 'Submit Document'}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-red-400"
                >
                  {deleteMutation.isPending ? 'Deleting...' : 'Delete Draft'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Details */}
        <div className="lg:col-span-1 space-y-6">
          {/* Document Info */}
          <div className="bg-white p-6 rounded-lg shadow">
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
              <div>
                <span className="font-medium">Type:</span>
                <p className="text-gray-600">{document.type}</p>
              </div>
              {document.type === 'FINANCIAL' && document.proposal && (
                <div>
                  <span className="font-medium">Linked Proposal:</span>
                  <p className="text-gray-600">{document.proposal.title}</p>
                </div>
              )}
            </div>
          </div>

          {/*    - only shown for non-draft documents */}
          {document.status !== 'DRAFT' && document.steps.length > 0 && (
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-xl font-semibold mb-4">Approval Workflow</h2>
              <div className="space-y-3">
                {(() => {
                  const rejectedIdx = document.steps.findIndex(s => s.status === 'REJECTED');
                  return rejectedIdx >= 0 ? document.steps.slice(0, rejectedIdx + 1) : document.steps;
                })().map((step, index) => (
                  <div key={step.id} className="flex items-start gap-3 pb-3 border-b last:border-b-0">
                    <div className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold bg-gray-200 text-gray-700">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-sm text-gray-900 truncate">
                          {step.assignedUser?.name || step.assignedRole}
                        </p>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                          step.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                          step.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                          step.status === 'SKIPPED_ON_LEAVE' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {step.status === 'SKIPPED_ON_LEAVE' ? 'SKIPPED' : step.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {step.assignedRole}
                      </p>
                      {step.feedback && (
                        <p className="mt-1 text-sm text-yellow-600 italic">
                          &ldquo;{step.feedback}&rdquo;
                        </p>
                      )}
                      {step.actedAt && (
                        <p className="text-xs text-gray-400 mt-1">
                          {new Date(step.actedAt).toLocaleString()}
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
            {document.status === 'PREVIEW' ? (
              <div className="text-center py-20">
                <p className="text-gray-600 mb-2">PDF not yet generated for preview documents.</p>
                <p className="text-sm text-gray-500">Edit this document and save to draft to generate the PDF with your embedded signature.</p>
              </div>
            ) : pdfUrl ? (
              <div className="border rounded" style={{ height: '800px' }}>
                <iframe
                  src={pdfUrl}
                  className="w-full h-full"
                  title="Document PDF"
                />
              </div>
            ) : (
              <div className="text-center py-20">
                <p className="text-gray-600">PDF loading</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
