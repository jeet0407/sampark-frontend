'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { API_BASE_URL } from '@/lib/api';
import axios from 'axios';

export default function DocumentPreviewPage() {
  const router = useRouter();
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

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
    axios
      .post(`${API_BASE_URL}/student/documents/preview`, payload, {
        withCredentials: true,
        responseType: 'blob',
      })
      .then((response) => {
        const blob = new Blob([response.data], { type: 'application/pdf' });
        const objectUrl = URL.createObjectURL(blob);
        setPdfUrl(objectUrl);
        setIsLoading(false);
      })
      .catch((error) => {
        console.error('Error loading preview:', error);
        alert('Error generating preview');
        setIsLoading(false);
      });
  }, [formData, router]);

  // Cleanup PDF URL on unmount
  useEffect(() => {
    return () => {
      if (pdfUrl && pdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  const handleSaveToDraft = async () => {
    if (!formData) return;

    setIsSaving(true);
    try {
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

      let response;
      if (editingDocumentId) {
        // Update existing draft
        response = await axios.patch(
          `${API_BASE_URL}/student/documents/${editingDocumentId}?status=DRAFT`,
          payload,
          { withCredentials: true }
        );
      } else {
        // Create new draft
        response = await axios.post(
          `${API_BASE_URL}/student/documents?status=DRAFT`,
          payload,
          { withCredentials: true }
        );
      }

      localStorage.removeItem('documentFormData');
      localStorage.removeItem('editingDocumentId');
      sessionStorage.removeItem('activeDocumentSession');
      sessionStorage.removeItem('previewDocumentData');
      router.push(`/dashboard/student/documents/${response.data.document.id}`);
    } catch (error) {
      console.error('Error saving draft:', error);
      alert('Error saving document as draft');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData) return;

    if (
      !confirm(
        'Are you sure you want to submit this document? Once submitted, it cannot be edited or deleted.'
      )
    ) {
      return;
    }

    setIsSaving(true);
    try {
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

      let response;
      if (editingDocumentId) {
        // Update and submit existing draft
        response = await axios.patch(
          `${API_BASE_URL}/student/documents/${editingDocumentId}?status=IN_PROGRESS`,
          payload,
          { withCredentials: true }
        );
      } else {
        // Create and submit new document
        response = await axios.post(
          `${API_BASE_URL}/student/documents?status=IN_PROGRESS`,
          payload,
          { withCredentials: true }
        );
      }

      localStorage.removeItem('documentFormData');
      localStorage.removeItem('editingDocumentId');
      sessionStorage.removeItem('activeDocumentSession');
      sessionStorage.removeItem('previewDocumentData');
      alert('Document submitted successfully!');
      router.push(`/dashboard/student/documents/${response.data.document.id}`);
    } catch (error) {
      console.error('Error submitting document:', error);
      alert('Error submitting document');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = () => {
    // Navigate back to edit page with document ID if editing
    if (editingDocumentId) {
      router.push(`/dashboard/student/documents/new?edit=${editingDocumentId}`);
    } else {
      router.push('/dashboard/student/documents/new');
    }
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
        <button
          onClick={handleEdit}
          className="mb-4 text-blue-600 hover:text-blue-700"
        >
          ← Back to Edit
        </button>

        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">
            {editingDocumentId ? 'Edit Document Preview' : 'Document Preview'}
          </h1>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveToDraft}
              disabled={isSaving}
              className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 disabled:bg-gray-400"
            >
              {isSaving ? 'Saving...' : 'Save to Draft'}
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSaving}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-blue-400"
            >
              {isSaving ? 'Submitting...' : 'Submit Document'}
            </button>
            <button
              onClick={handleEdit}
              className="px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700"
            >
              Edit
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg shadow">
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <p className="text-sm text-blue-800">
            This is a preview. You can Save to Draft (editable later), Submit (starts approval workflow), or Edit to make changes.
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
