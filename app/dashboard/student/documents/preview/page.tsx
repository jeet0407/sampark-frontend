'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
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

  const editingDocumentId = formData?.editDocumentId || null;

  useEffect(() => {
    if (!formData) {
      alert('No document data found. Please fill the form first.');
      router.push('/dashboard/student/documents/new');
      return;
    }

    // Prepare payload for preview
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

    // Fetch preview PDF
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

  // Cleanup PDF URL on unmount
  useEffect(() => {
    return () => {
      if (pdfUrl && pdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  // Save draft mutation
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
      queryClient.invalidateQueries({ queryKey: ['student-documents'] });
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-black">
        <div className="text-lg">Loading preview...</div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 text-black">
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">
            {editingDocumentId ? 'Edit Document Preview' : 'Document Preview'}
          </h1>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveToDraft}
              disabled={saveDraftMutation.isPending}
              className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 disabled:bg-gray-400"
            >
              {saveDraftMutation.isPending ? 'Saving...' : 'Save to Draft'}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg shadow">
        <div className="mb-4 p-3 bg-amber-50 border border-amber-300 rounded">
          <p className="text-sm font-semibold text-amber-800">
            ⚠ To edit this document, save to draft first. You can then edit it from the document details page.
          </p>
        </div>

        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <p className="text-sm text-blue-800">
            This is a preview. Save to Draft to embed your signature and store the document. You can submit or edit it later from the document details page.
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
