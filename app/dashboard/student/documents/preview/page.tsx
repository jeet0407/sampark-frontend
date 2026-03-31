'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { markDashboardForRefresh } from '@/lib/dashboardRefresh';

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

export default function DocumentPreviewPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  const { user } = useAuth({ required: true, allowedRoles: ['STUDENT_HEAD'] });

  // Fetch profile to check signature
  const { data: profile } = useQuery<Profile>({
    queryKey: ['student-profile'],
    queryFn: () => apiFetch<Profile>('/student/profile'),
    enabled: !!user,
  });

  // Load form data from sessionStorage
  const loadFormData = () => {
    if (typeof window === 'undefined') return null;
    const savedData = sessionStorage.getItem('previewDocumentData');
    if (!savedData) return null;
    try {
      return JSON.parse(savedData);
    } catch {
      return null;
    }
  };

  const [formData] = useState<{
    formData: Record<string, string | number | boolean>;
    financialItems: Array<{ description: string; amount: number }>;
    selectedFaculties: Array<{ facultyId: string; designation: string; mobileNumber: string }>;
    editDocumentId?: string | null;
  } | null>(loadFormData);

  // editDocumentId is the PREVIEW document ID (always set since creation page saves PREVIEW first)
  const editingDocumentId = formData?.editDocumentId || null;

  useEffect(() => {
    if (!formData) {
      alert('No document data found. Please fill the form first.');
      router.push('/dashboard/student/documents/new');
      return;
    }

    // Prepare payload for in-memory PDF preview (no S3 save)
    const payload = {
      documentNumber: formData.formData.documentNumber,
      chapterCode: formData.formData.chapterCode,
      subject: formData.formData.subject,
      scheduleDate: formData.formData.scheduleDate,
      scheduleDateRaw: formData.formData.scheduleDateRaw,
      eventVenue: formData.formData.eventVenue,
      eventTitle: formData.formData.eventTitle,
      eventCategory: formData.formData.eventCategory,
      briefDescription: formData.formData.briefDescription,
      objectives: formData.formData.objectives,
      targetAudience: formData.formData.targetAudience,
      expectedParticipants: formData.formData.expectedParticipants,
      judges: formData.formData.judges,
      financialItems: formData.financialItems,
      studentSignature: {
        name: formData.formData.studentName,
        rollNo: formData.formData.studentRollNo,
        branch: formData.formData.studentBranch,
        mobileNo: formData.formData.studentMobileNo,
      },
      facultySignatures: formData.selectedFaculties,
      officeUse: {
        proposedFromSponsor: formData.formData.proposedFromSponsor,
        proposedFromAllocated: formData.formData.proposedFromAllocated,
      },
      needsDirectorSignature: formData.formData.needsDirectorSignature,
    };

    // Fetch preview PDF (server-side render, no S3)
    const fetchPreview = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/student/documents/preview`,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }
        );
        
        if (!response.ok) throw new Error('Failed to generate preview');
        
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        setPdfUrl(objectUrl);
        setIsLoading(false);
      } catch (error) {
        console.error('Error loading preview:', error);
        alert('Error generating preview');
        setIsLoading(false);
      }
    };
    
    fetchPreview();
  }, [formData, router]);

  // Cleanup PDF blob URL on unmount
  useEffect(() => {
    return () => {
      if (pdfUrl && pdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  // Save to Draft mutation — converts PREVIEW→DRAFT (generates PDF + embeds signature + S3)
  const saveDraftMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>): Promise<{ document: { id: string } }> => {
      if (editingDocumentId) {
        return apiFetch<{ document: { id: string } }>(`/student/documents/${editingDocumentId}?status=DRAFT`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        return apiFetch<{ document: { id: string } }>('/student/documents?status=DRAFT', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
    },
    onSuccess: (data: { document: { id: string } }) => {
      localStorage.removeItem('documentFormData');
      localStorage.removeItem('editingDocumentId');
      sessionStorage.removeItem('activeDocumentSession');
      sessionStorage.removeItem('previewDocumentData');
      markDashboardForRefresh('/dashboard/student');
      queryClient.invalidateQueries({ queryKey: ['student', 'documents'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'stats'] });
      router.push(`/dashboard/student/documents/${data.document.id}`);
    },
    onError: (error: Error) => {
      console.error('Error saving draft:', error);
      const msg = error instanceof ApiError ? error.message : 'Error saving document as draft';
      if (msg.toLowerCase().includes('signature')) {
        alert('You must upload your digital signature from Profile before saving draft.');
      } else {
        alert(msg);
      }
    },
  });

  const handleSaveToDraft = async () => {
    if (!formData) return;

    // Check for signature before calling API
    if (!profile?.signatureUrl) {
      alert('You must upload your digital signature from Profile before saving draft.');
      return;
    }

    const payload = {
      documentNumber: formData.formData.documentNumber,
      chapterCode: formData.formData.chapterCode,
      subject: formData.formData.subject,
      scheduleDate: formData.formData.scheduleDate,
      scheduleDateRaw: formData.formData.scheduleDateRaw,
      eventVenue: formData.formData.eventVenue,
      eventTitle: formData.formData.eventTitle,
      eventCategory: formData.formData.eventCategory,
      briefDescription: formData.formData.briefDescription,
      objectives: formData.formData.objectives,
      targetAudience: formData.formData.targetAudience,
      expectedParticipants: formData.formData.expectedParticipants,
      judges: formData.formData.judges,
      financialItems: formData.financialItems,
      studentSignature: {
        name: formData.formData.studentName,
        rollNo: formData.formData.studentRollNo,
        branch: formData.formData.studentBranch,
        mobileNo: formData.formData.studentMobileNo,
      },
      facultySignatures: formData.selectedFaculties,
      officeUse: {
        proposedFromSponsor: formData.formData.proposedFromSponsor,
        proposedFromAllocated: formData.formData.proposedFromAllocated,
      },
      needsDirectorSignature: formData.formData.needsDirectorSignature,
    };

    saveDraftMutation.mutate(payload);
  };

  const handleEdit = () => {
    // SessionStorage still has the form data — navigate back to creation page
    router.push('/dashboard/student/documents/new?fromPreview=true');
  };

  const handleGoBack = () => {
    sessionStorage.removeItem('previewDocumentData');
    markDashboardForRefresh('/dashboard/student');
    queryClient.invalidateQueries({ queryKey: ['student', 'documents'] });
    queryClient.invalidateQueries({ queryKey: ['student', 'stats'] });
    router.push('/dashboard/student');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-black">
        <div className="text-lg">Loading preview...</div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 text-black">
      {/* Loading overlay during save-to-draft */}
      {saveDraftMutation.isPending && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl px-10 py-8 flex flex-col items-center gap-4 max-w-sm w-full mx-4">
            <svg className="animate-spin h-10 w-10 text-neutral-700" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="text-lg font-semibold text-neutral-800">Generating PDF & Embedding Signature...</p>
            <p className="text-sm text-neutral-500">This may take a moment. Please wait.</p>
          </div>
        </div>
      )}

      <div className="mb-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Document Preview</h1>
          <div className="flex items-center gap-3">
            <button
              onClick={handleGoBack}
              disabled={saveDraftMutation.isPending}
              className="px-4 py-2 bg-gray-300 text-gray-800 rounded hover:bg-gray-400 disabled:opacity-50"
            >
              Back
            </button>
            <button
              onClick={handleEdit}
              disabled={saveDraftMutation.isPending}
              className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 disabled:bg-gray-400"
            >
              Edit Document
            </button>
            <button
              onClick={handleSaveToDraft}
              disabled={saveDraftMutation.isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-blue-400"
            >
              Save to Draft
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg shadow">
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <p className="text-sm text-blue-800">
            This is a preview. Click <strong>Edit Document</strong> to go back and make changes, 
            or <strong>Save to Draft</strong> to embed your signature and save the document. 
            You can submit it later or edit draft from the document details page.
          </p>
        </div>

        {pdfUrl ? (
          <div className="border rounded" style={{ height: '800px' }}>
            <iframe src={pdfUrl} className="w-full h-full" title="Document Preview" />
          </div>
        ) : (
          <div className="text-center py-20">
            <p className="text-gray-600">PDF preview not available</p>
          </div>
        )}
      </div>
    </div>
  );
}
