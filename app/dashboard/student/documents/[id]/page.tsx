'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api';
import axios from 'axios';

interface Document {
  id: string;
  title: string;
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
  const documentId = params.id as string;
  
  const [document, setDocument] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadDocument = async () => {
      if (!documentId) return;
      
      try {
        const response = await axios.get(`${API_BASE_URL}/student/documents/${documentId}`, { withCredentials: true });
        setDocument(response.data);
        
        // Fetch PDF as blob and create object URL for iframe
        if (response.data.pdfUrl) {
          try {
            const pdfResponse = await axios.get(
              `${API_BASE_URL}/student/documents/${documentId}/pdf`,
              { 
                withCredentials: true,
                responseType: 'blob'
              }
            );
            const blob = new Blob([pdfResponse.data], { type: 'application/pdf' });
            const objectUrl = URL.createObjectURL(blob);
            
            // Clean up previous blob URL if exists
            setPdfUrl(prevUrl => {
              if (prevUrl && prevUrl.startsWith('blob:')) {
                URL.revokeObjectURL(prevUrl);
              }
              return objectUrl;
            });
          } catch (pdfError) {
            console.error('Error loading PDF:', pdfError);
          }
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Error loading document:', error);
        setLoading(false);
      }
    };

    loadDocument();

    // Cleanup on unmount or documentId change
    return () => {
      setPdfUrl(prevUrl => {
        if (prevUrl && prevUrl.startsWith('blob:')) {
          URL.revokeObjectURL(prevUrl);
        }
        return '';
      });
    };
  }, [documentId]);

  const handleSubmit = async () => {
    if (!documentId || !document) return;
    
    if (!confirm('Are you sure you want to submit this document? Once submitted, it cannot be edited or deleted.')) {
      return;
    }
    
    setIsSubmitting(true);
    try {
      await axios.patch(
        `${API_BASE_URL}/student/documents/${documentId}/submit`,
        {},
        { withCredentials: true }
      );
      
      alert('Document submitted successfully!');
      // Reload the document to show updated status
      window.location.reload();
    } catch (error) {
      console.error('Error submitting document:', error);
      alert('Error submitting document');
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!documentId) return;
    
    if (!confirm('Are you sure you want to delete this draft document? This action cannot be undone.')) {
      return;
    }
    
    setIsDeleting(true);
    try {
      await axios.delete(
        `${API_BASE_URL}/student/documents/${documentId}`,
        { withCredentials: true }
      );
      
      alert('Document deleted successfully');
      router.push('/dashboard/student');
    } catch (error) {
      console.error('Error deleting document:', error);
      alert('Error deleting document');
      setIsDeleting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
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

  const getStepStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'text-gray-600';
      case 'APPROVED':
        return 'text-green-600';
      case 'REJECTED':
        return 'text-red-600';
      case 'SKIPPED_ON_LEAVE':
        return 'text-yellow-600';
      default:
        return 'text-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-black">
        <div className="text-lg">Loading document...</div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-lg mb-4">Document not found</div>
        <button
          onClick={() => router.push('/dashboard/student/documents')}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Back to Documents
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 text-black">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => router.push('/dashboard/student')}
          className="mb-4 text-blue-600 hover:text-blue-700"
        >
          ← Back to Documents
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
            {document.status === 'DRAFT' && (
              <>
                <button
                  onClick={() => {
                    // Save document metadata to localStorage for editing
                    if (document.metadata) {
                      const formDataToSave = {
                        formData: {
                          documentNumber: document.metadata.documentNumber || '',
                          chapterCode: document.metadata.chapterCode || '',
                          subject: document.metadata.subject || '',
                          scheduleDate: document.metadata.scheduleDate || '',
                          eventVenue: document.metadata.eventVenue || '',
                          eventTitle: document.metadata.eventTitle || '',
                          eventCategory: document.metadata.eventCategory || '',
                          briefDescription: document.metadata.briefDescription || '',
                          objectives: document.metadata.objectives || '',
                          targetAudience: document.metadata.targetAudience || '',
                          expectedParticipants: document.metadata.expectedParticipants || 0,
                          judges: document.metadata.judges || '',
                          studentName: document.metadata.studentSignature?.name || '',
                          studentRollNo: document.metadata.studentSignature?.rollNo || '',
                          studentBranch: document.metadata.studentSignature?.branch || '',
                          studentMobileNo: document.metadata.studentSignature?.mobileNo || '',
                          proposedFromSponsor: document.metadata.officeUse?.proposedFromSponsor || 0,
                          proposedFromAllocated: document.metadata.officeUse?.proposedFromAllocated || 0,
                          needsDirectorSignature: document.metadata.needsDirectorSignature || false,
                        },
                        financialItems: document.metadata.financialItems || [{ description: '', amount: 0 }],
                        selectedFaculties: document.metadata.facultySignatures || [],
                      };
                      localStorage.setItem('documentFormData', JSON.stringify(formDataToSave));
                      localStorage.setItem('editingDocumentId', documentId);
                    }
                    router.push('/dashboard/student/documents/new');
                  }}
                  className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                >
                  Edit Draft
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-blue-400"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Document'}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-red-400"
                >
                  {isDeleting ? 'Deleting...' : 'Delete Draft'}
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
            </div>
          </div>

          {/* Workflow Steps */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Approval Workflow</h2>
            <div className="space-y-4">
              {document.steps.map((step) => (
                <div key={step.id} className="border-l-4 border-gray-300 pl-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium">Step {step.stepOrder}</div>
                      <div className="text-sm text-gray-600">{step.assignedRole.replace(/_/g, ' ')}</div>
                      {step.assignedUser && (
                        <div className="text-sm text-gray-500 mt-1">
                          Handled by: {step.assignedUser.name}
                        </div>
                      )}
                      {step.feedback && (
                        <div className="text-sm mt-2 p-2 bg-gray-50 rounded">
                          <strong>Feedback:</strong> {step.feedback}
                        </div>
                      )}
                    </div>
                    <span className={`text-sm font-semibold ${getStepStatusColor(step.status)}`}>
                      {step.status}
                    </span>
                  </div>
                  {step.actedAt && (
                    <div className="text-xs text-gray-500 mt-1">
                      {new Date(step.actedAt).toLocaleString()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column - PDF Viewer */}
        <div className="lg:col-span-2">
          <div className="bg-white p-4 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Document PDF</h2>
            {pdfUrl ? (
              <div className="border rounded" style={{ height: '800px' }}>
                <iframe
                  src={pdfUrl}
                  className="w-full h-full"
                  title="Document PDF"
                />
              </div>
            ) : (
              <div className="text-center py-20">
                <p className="text-gray-600">PDF not available</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
