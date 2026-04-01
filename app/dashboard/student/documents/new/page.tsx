'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { type FinancialItem } from '@/lib/pdf';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { sanitizeText, sanitizeFormData } from '@/lib/sanitize';

interface Faculty {
  id: string;
  name: string;
  email: string;
  department: string;
  isOnLeave: boolean;
}

interface ClubData {
  id: string;
  name: string;
  email: string;
  sponsorBudget: number;
  allocatedBudget: number;
  allocatedSpent: number;
  allocatedRemaining: number;
  totalAvailable: number;
}

interface DocumentData {
  id: string;
  status: string;
  metadata?: {
    documentNumber?: string;
    chapterCode?: string;
    subject?: string;
    scheduleDate?: string;
    scheduleDateRaw?: string;
    eventVenue?: string;
    eventTitle?: string;
    eventCategory?: string;
    briefDescription?: string;
    objectives?: string;
    targetAudience?: string;
    expectedParticipants?: number;
    judges?: string;
    studentSignature?: {
      name?: string;
      rollNo?: string;
      branch?: string;
      mobileNo?: string;
    };
    officeUse?: {
      proposedFromSponsor?: number;
      proposedFromAllocated?: number;
    };
    needsDirectorSignature?: boolean;
    financialItems?: FinancialItem[];
    facultySignatures?: Array<{
      facultyId: string;
      designation: string;
      mobileNumber: string;
    }>;
  };
}

export default function NewDocumentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editDocumentId = searchParams.get('edit'); // Get document ID from URL if editing
  const fromPreview = searchParams.get('fromPreview') === 'true';

  useAuth({ required: true, allowedRoles: ['STUDENT_HEAD'] });

  // Form data state
  const [formData, setFormData] = useState({
    documentNumber: '',
    chapterCode: '',
    subject: '',
    scheduleDate: '',
    scheduleDateRaw: '',
    eventVenue: '',
    eventTitle: '',
    eventCategory: '',
    briefDescription: '',
    objectives: '',
    targetAudience: '',
    expectedParticipants: 0,
    judges: '',
    studentName: '',
    studentRollNo: '',
    studentBranch: '',
    studentMobileNo: '',
    proposedFromSponsor: 0,
    proposedFromAllocated: 0,
    needsDirectorSignature: false,
  });

  // Financial items state
  const [financialItems, setFinancialItems] = useState<FinancialItem[]>([
    { description: '', amount: 0 },
  ]);

  // Selected faculties
  const [selectedFaculties, setSelectedFaculties] = useState<
    Array<{
      facultyId: string;
      designation: string;
      mobileNumber: string;
    }>
  >([]);

  // Inline validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Signature missing modal for submit intent
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  // Fetch faculties list
  const facultiesQuery = useQuery({
    queryKey: ['faculties'],
    queryFn: ({ signal }) => apiFetch<Faculty[]>('/public/faculties', { signal }),
  });

  // Fetch club data
  const clubQuery = useQuery({
    queryKey: ['student-club'],
    queryFn: ({ signal }) => apiFetch<ClubData>('/student/club', { signal }),
  });

  // Fetch document data if editing
  const documentQuery = useQuery({
    queryKey: ['student-document', editDocumentId],
    queryFn: ({ signal }) => 
      apiFetch<DocumentData>(`/student/documents/${editDocumentId}`, { signal }),
    enabled: !!editDocumentId,
  });

  // Prefill form data from loaded document during render (not in effect)
  // React supports setState during render when gated to prevent infinite loops.
  // See: https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [initializedDocId, setInitializedDocId] = useState<string | null>(null);
  const [initializedFromPreview, setInitializedFromPreview] = useState(false);
  const [sessionEditDocId, setSessionEditDocId] = useState<string | null>(null);
  const loadedDoc = documentQuery.data;

  if (loadedDoc && editDocumentId && initializedDocId !== editDocumentId) {
    setInitializedDocId(editDocumentId);
    if (loadedDoc.metadata) {
      setFormData({
        documentNumber: loadedDoc.metadata.documentNumber || '',
        chapterCode: loadedDoc.metadata.chapterCode || '',
        subject: loadedDoc.metadata.subject || '',
        scheduleDate: loadedDoc.metadata.scheduleDate || '',
        scheduleDateRaw: loadedDoc.metadata.scheduleDateRaw || '',
        eventVenue: loadedDoc.metadata.eventVenue || '',
        eventTitle: loadedDoc.metadata.eventTitle || '',
        eventCategory: loadedDoc.metadata.eventCategory || '',
        briefDescription: loadedDoc.metadata.briefDescription || '',
        objectives: loadedDoc.metadata.objectives || '',
        targetAudience: loadedDoc.metadata.targetAudience || '',
        expectedParticipants: loadedDoc.metadata.expectedParticipants || 0,
        judges: loadedDoc.metadata.judges || '',
        studentName: loadedDoc.metadata.studentSignature?.name || '',
        studentRollNo: loadedDoc.metadata.studentSignature?.rollNo || '',
        studentBranch: loadedDoc.metadata.studentSignature?.branch || '',
        studentMobileNo: loadedDoc.metadata.studentSignature?.mobileNo || '',
        proposedFromSponsor: loadedDoc.metadata.officeUse?.proposedFromSponsor || 0,
        proposedFromAllocated: loadedDoc.metadata.officeUse?.proposedFromAllocated || 0,
        needsDirectorSignature: loadedDoc.metadata.needsDirectorSignature || false,
      });
      setFinancialItems(loadedDoc.metadata.financialItems || [{ description: '', amount: 0 }]);
      setSelectedFaculties(loadedDoc.metadata.facultySignatures || []);
    }
  }

  // Restore form data from sessionStorage when coming back from preview
  if (fromPreview && !editDocumentId && !initializedFromPreview) {
    const savedPreview = typeof window !== 'undefined' ? sessionStorage.getItem('previewDocumentData') : null;
    if (savedPreview) {
      try {
        const parsed = JSON.parse(savedPreview);
        setInitializedFromPreview(true);
        if (parsed.formData) {
          setFormData({
            documentNumber: parsed.formData.documentNumber || '',
            chapterCode: parsed.formData.chapterCode || '',
            subject: parsed.formData.subject || '',
            scheduleDate: parsed.formData.scheduleDate || '',
            scheduleDateRaw: parsed.formData.scheduleDateRaw || '',
            eventVenue: parsed.formData.eventVenue || '',
            eventTitle: parsed.formData.eventTitle || '',
            eventCategory: parsed.formData.eventCategory || '',
            briefDescription: parsed.formData.briefDescription || '',
            objectives: parsed.formData.objectives || '',
            targetAudience: parsed.formData.targetAudience || '',
            expectedParticipants: parsed.formData.expectedParticipants || 0,
            judges: parsed.formData.judges || '',
            studentName: parsed.formData.studentName || '',
            studentRollNo: parsed.formData.studentRollNo || '',
            studentBranch: parsed.formData.studentBranch || '',
            studentMobileNo: parsed.formData.studentMobileNo || '',
            proposedFromSponsor: parsed.formData.proposedFromSponsor || 0,
            proposedFromAllocated: parsed.formData.proposedFromAllocated || 0,
            needsDirectorSignature: parsed.formData.needsDirectorSignature || false,
          });
          setFinancialItems(parsed.financialItems || [{ description: '', amount: 0 }]);
          setSelectedFaculties(parsed.selectedFaculties || []);
          if (parsed.editDocumentId) {
            setSessionEditDocId(parsed.editDocumentId);
          }
        }
      } catch {
        setInitializedFromPreview(true);
      }
    } else {
      setInitializedFromPreview(true);
    }
  }

  // Redirect non-editable documents (side-effect must stay in useEffect)
  useEffect(() => {
    if (
      documentQuery.data &&
      documentQuery.data.status !== 'DRAFT' &&
      documentQuery.data.status !== 'PREVIEW'
    ) {
      alert('Only draft or preview documents can be edited');
      router.push(`/dashboard/student/documents/${editDocumentId}`);
    }
  }, [documentQuery.data, editDocumentId, router]);

  // Show error if document query fails
  useEffect(() => {
    if (documentQuery.isError) {
      alert('Error loading document for editing');
      router.push('/dashboard/student');
    }
  }, [documentQuery.isError, router]);

  const addFinancialItem = () => {
    setFinancialItems([...financialItems, { description: '', amount: 0 }]);
  };

  const removeFinancialItem = (index: number) => {
    if (financialItems.length > 1) {
      setFinancialItems(financialItems.filter((_, i) => i !== index));
    }
  };

  const updateFinancialItem = (index: number, field: keyof FinancialItem, value: string | number) => {
    const updated = [...financialItems];
    updated[index] = { ...updated[index], [field]: value };
    setFinancialItems(updated);
  };

  const addFaculty = () => {
    setSelectedFaculties([
      ...selectedFaculties,
      { facultyId: '', designation: '', mobileNumber: '' },
    ]);
  };

  const removeFaculty = (index: number) => {
    setSelectedFaculties(selectedFaculties.filter((_, i) => i !== index));
  };

  const updateFaculty = (
    index: number,
    field: 'facultyId' | 'designation' | 'mobileNumber',
    value: string
  ) => {
    const updated = [...selectedFaculties];
    updated[index] = { ...updated[index], [field]: value };
    setSelectedFaculties(updated);
  };

  const updateFormTextField = (field: keyof typeof formData, value: string) => {
    setFormData({ ...formData, [field]: value });
  };

  const validateBudgetAllocation = (validationErrors: Record<string, string>) => {
    if (!clubData) return;

    if (formData.proposedFromSponsor > clubData.sponsorBudget) {
      validationErrors.proposedFromSponsor = `Proposed sponsorship amount cannot exceed the available sponsor budget of Rs ${clubData.sponsorBudget.toLocaleString('en-IN')}.`;
    }

    if (formData.proposedFromAllocated > clubData.allocatedRemaining) {
      validationErrors.proposedFromAllocated = `Proposed allocated amount cannot exceed the remaining allocated budget of Rs ${clubData.allocatedRemaining.toLocaleString('en-IN')}.`;
    }
  };

  const handlePreview = () => {
    // Validate form before navigation
    const validationErrors: Record<string, string> = {};

    if (!formData.documentNumber.trim()) validationErrors.documentNumber = 'Document number is required.';
    if (!formData.chapterCode.trim()) validationErrors.chapterCode = 'Chapter/Club code is required.';
    if (!formData.subject.trim()) validationErrors.subject = 'Subject is required.';
    if (!formData.scheduleDateRaw) {
      validationErrors.scheduleDateRaw = 'Schedule date is required.';
    } else {
      const selectedDate = new Date(formData.scheduleDateRaw + 'T00:00:00');
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const minDate = new Date(today);
      minDate.setDate(minDate.getDate() + 0); //FIXIT: Change to 15 when testing is done
      if (selectedDate < minDate) {
        validationErrors.scheduleDateRaw = 'Event date must be at least 15 days from today.';
      }
    }
    if (!formData.eventVenue.trim()) validationErrors.eventVenue = 'Event venue is required.';
    if (!formData.eventTitle.trim()) validationErrors.eventTitle = 'Event title is required.';
    if (!formData.eventCategory.trim()) validationErrors.eventCategory = 'Event category is required.';
    if (!formData.briefDescription.trim()) validationErrors.briefDescription = 'Brief description is required.';
    if (!formData.objectives.trim()) validationErrors.objectives = 'Objectives are required.';
    if (!formData.targetAudience.trim()) validationErrors.targetAudience = 'Target audience is required.';
    if (!formData.expectedParticipants || formData.expectedParticipants <= 0) validationErrors.expectedParticipants = 'Expected participants must be greater than 0.';
    if (!formData.judges.trim()) validationErrors.judges = 'Judges information is required.';

    // Financial items
    if (financialItems.length === 0) {
      validationErrors.financialItems = 'At least one financial item is required.';
    } else {
      for (let i = 0; i < financialItems.length; i++) {
        if (!financialItems[i].description.trim()) {
          validationErrors[`financialItem_${i}_desc`] = `Item ${i + 1}: description is required.`;
        }
        if (!financialItems[i].amount || financialItems[i].amount <= 0) {
          validationErrors[`financialItem_${i}_amt`] = `Item ${i + 1}: amount must be greater than 0.`;
        }
      }
    }

    // Student details
    if (!formData.studentName.trim()) validationErrors.studentName = 'Student name is required.';
    if (!formData.studentRollNo.trim()) validationErrors.studentRollNo = 'Roll number is required.';
    if (!formData.studentBranch.trim()) validationErrors.studentBranch = 'Branch is required.';
    if (!formData.studentMobileNo.trim()) {
      validationErrors.studentMobileNo = 'Mobile number is required.';
    } else if (!/^\d{10}$/.test(formData.studentMobileNo)) {
      validationErrors.studentMobileNo = 'Mobile number must be exactly 10 digits.';
    }

    // Budget allocation
    validateBudgetAllocation(validationErrors);

    // Faculty selection — at least one with complete data
    if (selectedFaculties.length === 0) {
      validationErrors.faculty = 'Please select at least one faculty approver.';
    } else {
      for (let i = 0; i < selectedFaculties.length; i++) {
        if (!selectedFaculties[i].facultyId) {
          validationErrors[`faculty_${i}_id`] = `Faculty ${i + 1}: please select a faculty member.`;
        }
        if (!selectedFaculties[i].designation.trim()) {
          validationErrors[`faculty_${i}_desg`] = `Faculty ${i + 1}: designation is required.`;
        }
        if (!selectedFaculties[i].mobileNumber || !/^\d{10}$/.test(selectedFaculties[i].mobileNumber)) {
          validationErrors[`faculty_${i}_mob`] = `Faculty ${i + 1}: valid 10-digit mobile number is required.`;
        }
      }
    }

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      // Scroll to first error
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // DO NOT check signature — preview is allowed without signature

    // Sanitize all form data before saving
    const sanitizedFormData = sanitizeFormData(formData);
    const sanitizedFinancialItems = financialItems.map(item => ({
      ...item,
      description: sanitizeText(item.description),
    }));
    const sanitizedFaculties = selectedFaculties.map(f => ({
      ...f,
      designation: sanitizeText(f.designation),
      mobileNumber: sanitizeText(f.mobileNumber),
    }));

    // Save form data to sessionStorage for preview page (no DB call needed)
    const effectiveEditDocId = editDocumentId || sessionEditDocId;
    const dataToSave = {
      formData: sanitizedFormData,
      financialItems: sanitizedFinancialItems,
      selectedFaculties: sanitizedFaculties,
      editDocumentId: effectiveEditDocId,
    };
    sessionStorage.setItem('previewDocumentData', JSON.stringify(dataToSave));

    // Navigate to preview page
    router.push('/dashboard/student/documents/preview');
  };

  const isLoading = facultiesQuery.isLoading || clubQuery.isLoading || (editDocumentId && documentQuery.isLoading);
  const isError = facultiesQuery.isError || clubQuery.isError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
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
          <div className="text-lg text-gray-600">Loading...</div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-600 font-medium mb-4">❌ Failed to load required data</p>
          <button
            onClick={() => {
              facultiesQuery.refetch();
              clubQuery.refetch();
            }}
            className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const faculties = facultiesQuery.data || [];
  const clubData = clubQuery.data || null;

  return (
    <div className="max-w-4xl mx-auto p-6 text-black">
      <Link
        href="/dashboard/student"
        className="mb-4 inline-block text-blue-600 hover:text-blue-700"
      >
        ← Back to Dashboard
      </Link>
      <h1 className="text-3xl font-bold mb-6">
        {editDocumentId ? 'Edit Event Document' : 'Create New Event Document'}
      </h1>

      {/* Signature Missing Modal */}
      {showSignatureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Signature Required</h3>
            <p className="text-gray-700 mb-5">
              You must upload your digital signature before submitting this document.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowSignatureModal(false)}
                className="px-4 py-2 text-gray-600 bg-gray-100 rounded hover:bg-gray-200"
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

      <form className="space-y-6">
        {/* Validation Error Summary */}
        {Object.keys(errors).length > 0 && (
          <div className="p-4 bg-red-50 border border-red-300 rounded-lg">
            <p className="text-sm font-semibold text-red-800 mb-2">Please fix the following errors:</p>
            <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
              {Object.values(errors).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Section 1: Basic Event Details */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Basic Event Details</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Document Number (No.)</label>
              <input
                type="text"
                value={formData.documentNumber}
                onChange={(e) => { updateFormTextField('documentNumber', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.documentNumber; return n; }); }}
                placeholder="e.g., CSI/2026/001"
                className={`w-full px-3 py-2 border rounded ${errors.documentNumber ? 'border-red-500' : ''}`}
                required
              />
              {errors.documentNumber && <p className="text-red-500 text-xs mt-1">{errors.documentNumber}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Chapter/Club Code No</label>
              <input
                type="text"
                value={formData.chapterCode}
                onChange={(e) => { updateFormTextField('chapterCode', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.chapterCode; return n; }); }}
                placeholder="e.g., 047/007"
                className={`w-full px-3 py-2 border rounded ${errors.chapterCode ? 'border-red-500' : ''}`}
                required
              />
              {errors.chapterCode && <p className="text-red-500 text-xs mt-1">{errors.chapterCode}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Subject</label>
              <input
                type="text"
                value={formData.subject}
                onChange={(e) => { updateFormTextField('subject', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.subject; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.subject ? 'border-red-500' : ''}`}
                required
              />
              {errors.subject && <p className="text-red-500 text-xs mt-1">{errors.subject}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Schedule of Event (Date, Day)</label>
              <input
                type="date"
                value={formData.scheduleDateRaw}
                min={
                  (() => {
                    const minDate = new Date();
                    minDate.setDate(minDate.getDate() + 0); //FIXIT: Change to 15 when testing is done
                    return minDate.toISOString().split('T')[0];
                  })()
                }
                onChange={(e) => {
                  const selectedDate = new Date(e.target.value + 'T00:00:00');
                  
                  // Validate: must be at least 15 days from today
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const minDate = new Date(today);
                  minDate.setDate(minDate.getDate() + 0); //FIXIT: Change to 15 when testing is done
                  
                  if (selectedDate < minDate) {
                    setErrors((prev) => ({ ...prev, scheduleDateRaw: 'Event date must be at least 15 days from today.' }));
                    setFormData({ ...formData, scheduleDate: '', scheduleDateRaw: e.target.value });
                    return;
                  }
                  
                  const day = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
                  const dateNum = selectedDate.getDate();
                  const suffix = 
                    dateNum === 1 || dateNum === 21 || dateNum === 31 ? 'st' :
                    dateNum === 2 || dateNum === 22 ? 'nd' :
                    dateNum === 3 || dateNum === 23 ? 'rd' : 'th';
                  const month = selectedDate.toLocaleDateString('en-US', { month: 'long' });
                  const year = selectedDate.getFullYear();
                  const formattedDate = `${dateNum}${suffix} ${month} ${year}, ${day}`;
                  setFormData({ 
                    ...formData, 
                    scheduleDate: formattedDate,
                    scheduleDateRaw: e.target.value 
                  });
                  setErrors((prev) => { const n = { ...prev }; delete n.scheduleDateRaw; return n; });
                }}
                className={`w-full px-3 py-2 border rounded ${errors.scheduleDateRaw ? 'border-red-500' : ''}`}
                required
              />
              {errors.scheduleDateRaw && <p className="text-red-500 text-xs mt-1">{errors.scheduleDateRaw}</p>}
              {formData.scheduleDate && (
                <p className="text-sm text-gray-600 mt-1">Selected: {formData.scheduleDate}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Event Venue</label>
              <input
                type="text"
                value={formData.eventVenue}
                onChange={(e) => { updateFormTextField('eventVenue', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.eventVenue; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.eventVenue ? 'border-red-500' : ''}`}
                required
              />
              {errors.eventVenue && <p className="text-red-500 text-xs mt-1">{errors.eventVenue}</p>}
            </div>
          </div>
        </div>

        {/* Section 2: About the Event */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">About the Event</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Title of the Event</label>
              <input
                type="text"
                value={formData.eventTitle}
                onChange={(e) => { updateFormTextField('eventTitle', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.eventTitle; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.eventTitle ? 'border-red-500' : ''}`}
                required
              />
              {errors.eventTitle && <p className="text-red-500 text-xs mt-1">{errors.eventTitle}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Category of the Event</label>
              <input
                type="text"
                value={formData.eventCategory}
                onChange={(e) => { updateFormTextField('eventCategory', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.eventCategory; return n; }); }}
                placeholder="e.g., Technical, Cultural, Sports, Workshop, Seminar, Competition"
                className={`w-full px-3 py-2 border rounded ${errors.eventCategory ? 'border-red-500' : ''}`}
                required
              />
              {errors.eventCategory && <p className="text-red-500 text-xs mt-1">{errors.eventCategory}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Brief Description (Maximum 100 Words)
              </label>
              <textarea
                value={formData.briefDescription}
                onChange={(e) => { updateFormTextField('briefDescription', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.briefDescription; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.briefDescription ? 'border-red-500' : ''}`}
                rows={3}
                maxLength={500}
                required
              />
              {errors.briefDescription && <p className="text-red-500 text-xs mt-1">{errors.briefDescription}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Objectives (Maximum 100 Words)
              </label>
              <textarea
                value={formData.objectives}
                onChange={(e) => { updateFormTextField('objectives', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.objectives; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.objectives ? 'border-red-500' : ''}`}
                rows={3}
                maxLength={500}
                required
              />
              {errors.objectives && <p className="text-red-500 text-xs mt-1">{errors.objectives}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Target Audience</label>
              <input
                type="text"
                value={formData.targetAudience}
                onChange={(e) => { updateFormTextField('targetAudience', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.targetAudience; return n; }); }}
                placeholder="e.g., All students, 1st year students, etc."
                className={`w-full px-3 py-2 border rounded ${errors.targetAudience ? 'border-red-500' : ''}`}
                required
              />
              {errors.targetAudience && <p className="text-red-500 text-xs mt-1">{errors.targetAudience}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Expected Number of Participants</label>
              <input
                type="number"
                value={formData.expectedParticipants}
                onChange={(e) => { setFormData({ ...formData, expectedParticipants: parseInt(e.target.value) || 0 }); setErrors((prev) => { const n = { ...prev }; delete n.expectedParticipants; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.expectedParticipants ? 'border-red-500' : ''}`}
                min="0"
                required
              />
              {errors.expectedParticipants && <p className="text-red-500 text-xs mt-1">{errors.expectedParticipants}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Name of Judges / Expert (Minimum 2) with designation / institute / company
              </label>
              <textarea
                value={formData.judges}
                onChange={(e) => { updateFormTextField('judges', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.judges; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.judges ? 'border-red-500' : ''}`}
                rows={3}
                placeholder="List judges with their designations and affiliations"
                required
              />
              {errors.judges && <p className="text-red-500 text-xs mt-1">{errors.judges}</p>}
            </div>
          </div>
        </div>

        {/* Section 3: Financial Proposal */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Financial Proposal</h2>
          {errors.financialItems && <p className="text-red-500 text-sm mb-3">{errors.financialItems}</p>}
          
          <div className="space-y-3">
            {financialItems.map((item, index) => (
              <div key={index}>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Item description"
                      value={item.description}
                      onChange={(e) => { updateFinancialItem(index, 'description', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n[`financialItem_${index}_desc`]; delete n.financialItems; return n; }); }}
                      className={`w-full px-3 py-2 border rounded ${errors[`financialItem_${index}_desc`] ? 'border-red-500' : ''}`}
                      required
                    />
                    {errors[`financialItem_${index}_desc`] && <p className="text-red-500 text-xs mt-1">{errors[`financialItem_${index}_desc`]}</p>}
                  </div>
                  <div className="w-32">
                    <input
                      type="number"
                      placeholder="Amount"
                      value={item.amount}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value) || 0;
                        if (value < 0) {
                          alert('Amount cannot be negative');
                          return;
                        }
                        updateFinancialItem(index, 'amount', value);
                        setErrors((prev) => { const n = { ...prev }; delete n[`financialItem_${index}_amt`]; delete n.financialItems; return n; });
                      }}
                      className={`w-full px-3 py-2 border rounded ${errors[`financialItem_${index}_amt`] ? 'border-red-500' : ''}`}
                      min="0"
                      required
                    />
                    {errors[`financialItem_${index}_amt`] && <p className="text-red-500 text-xs mt-1">{errors[`financialItem_${index}_amt`]}</p>}
                  </div>
                  {financialItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeFinancialItem(index)}
                      className="px-3 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          
          <button
            type="button"
            onClick={addFinancialItem}
            className="mt-3 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
          >
            Add Item
          </button>

          <div className="mt-4 p-3 bg-gray-100 rounded">
            <strong>Total: Rs {financialItems.reduce((sum, item) => sum + item.amount, 0).toLocaleString('en-IN')}</strong>
          </div>
        </div>

        {/* Section 4: Student Signature */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Student Head Details</h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                type="text"
                value={formData.studentName}
                onChange={(e) => { updateFormTextField('studentName', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.studentName; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.studentName ? 'border-red-500' : ''}`}
                required
              />
              {errors.studentName && <p className="text-red-500 text-xs mt-1">{errors.studentName}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Admission No</label>
              <input
                type="text"
                value={formData.studentRollNo}
                onChange={(e) => { updateFormTextField('studentRollNo', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.studentRollNo; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.studentRollNo ? 'border-red-500' : ''}`}
                required
              />
              {errors.studentRollNo && <p className="text-red-500 text-xs mt-1">{errors.studentRollNo}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Branch</label>
              <input
                type="text"
                value={formData.studentBranch}
                onChange={(e) => { updateFormTextField('studentBranch', e.target.value); setErrors((prev) => { const n = { ...prev }; delete n.studentBranch; return n; }); }}
                className={`w-full px-3 py-2 border rounded ${errors.studentBranch ? 'border-red-500' : ''}`}
                required
              />
              {errors.studentBranch && <p className="text-red-500 text-xs mt-1">{errors.studentBranch}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Mobile No</label>
              <input
                type="tel"
                value={formData.studentMobileNo}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '');
                  if (value.length <= 10) {
                    updateFormTextField('studentMobileNo', value);
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.studentMobileNo;
                      return next;
                    });
                  }
                }}
                pattern="[0-9]{10}"
                maxLength={10}
                placeholder="10 digit mobile number"
                className={`w-full px-3 py-2 border rounded ${errors.studentMobileNo ? 'border-red-500' : ''}`}
                required
              />
              {formData.studentMobileNo && formData.studentMobileNo.length !== 10 && (
                <p className="text-red-500 text-xs mt-1">Mobile number must be exactly 10 digits</p>
              )}
              {errors.studentMobileNo && <p className="text-red-500 text-xs mt-1">{errors.studentMobileNo}</p>}
            </div>
          </div>
        </div>

        {/* Section 5: Faculty Signatures */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Faculty Signatures</h2>
          {errors.faculty && <p className="text-red-500 text-sm mb-3">{errors.faculty}</p>}
          <p className="mb-4 text-sm text-gray-500">
            Faculty members who are on leave are shown in the list but cannot be selected.
          </p>
          
          <div className="space-y-4">
            {selectedFaculties.map((sf, index) => {
              // Filter out already selected faculties (except current selection)
              const availableFaculties = faculties.filter(
                (faculty) =>
                  !selectedFaculties.some(
                    (selected, idx) =>
                      idx !== index && selected.facultyId === faculty.id
                  )
              );
              
              return (
                <div key={index} className="p-4 border rounded space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Select Faculty</label>
                      <select
                        value={sf.facultyId}
                        onChange={(e) => updateFaculty(index, 'facultyId', e.target.value)}
                        className="w-full px-3 py-2 border rounded"
                        required
                      >
                        <option value="">Select...</option>
                        {availableFaculties.map((faculty) => (
                          <option
                            key={faculty.id}
                            value={faculty.id}
                            disabled={faculty.isOnLeave}
                          >
                            {faculty.name} - {faculty.department}{faculty.isOnLeave ? ' (On Leave)' : ''}
                          </option>
                        ))}
                      </select>
                      {sf.facultyId && (() => {
                        const selectedFaculty = faculties.find((faculty) => faculty.id === sf.facultyId);
                        return selectedFaculty?.isOnLeave ? (
                          <p className="mt-1 text-xs font-medium text-amber-600">
                            This faculty is currently on leave.
                          </p>
                        ) : null;
                      })()}
                    </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Designation</label>
                    <input
                      type="text"
                      value={sf.designation}
                      onChange={(e) => updateFaculty(index, 'designation', e.target.value)}
                      className="w-full px-3 py-2 border rounded"
                      placeholder="e.g., Faculty Advisor"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      value={sf.mobileNumber}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, '');
                        if (value.length <= 10) {
                          updateFaculty(index, 'mobileNumber', value);
                        }
                      }}
                      pattern="[0-9]{10}"
                      maxLength={10}
                      placeholder="10 digit mobile number"
                      className="w-full px-3 py-2 border rounded"
                      required
                    />
                    {sf.mobileNumber && sf.mobileNumber.length !== 10 && (
                      <p className="text-red-500 text-xs mt-1">Mobile number must be exactly 10 digits</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeFaculty(index)}
                  className="px-3 py-1 bg-red-500 text-white text-sm rounded hover:bg-red-600"
                >
                  Remove Faculty
                </button>
              </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addFaculty}
            className="mt-3 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Add Faculty
          </button>
        </div>

        {/* Section 6: Office Use */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Office Use (Budget Allocation)</h2>
          
          {clubData && (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 rounded">
                <p><strong>Available Sponsor Budget:</strong> Rs {clubData.sponsorBudget.toLocaleString('en-IN')}</p>
                <p><strong>Remaining Allocated Budget:</strong> Rs {clubData.allocatedRemaining.toLocaleString('en-IN')}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Proposed from Sponsorship Budget
                  </label>
                  <input
                    type="number"
                    value={formData.proposedFromSponsor}
                    onChange={(e) => {
                      setFormData({ ...formData, proposedFromSponsor: parseFloat(e.target.value) || 0 });
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.proposedFromSponsor;
                        return next;
                      });
                    }}
                    className={`w-full px-3 py-2 border rounded ${errors.proposedFromSponsor ? 'border-red-500' : ''}`}
                    min="0"
                    max={clubData.sponsorBudget}
                  />
                  {errors.proposedFromSponsor && (
                    <p className="text-red-500 text-sm mt-1">{errors.proposedFromSponsor}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Proposed from Allocated Budget
                  </label>
                  <input
                    type="number"
                    value={formData.proposedFromAllocated}
                    onChange={(e) => {
                      setFormData({ ...formData, proposedFromAllocated: parseFloat(e.target.value) || 0 });
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.proposedFromAllocated;
                        return next;
                      });
                    }}
                    className={`w-full px-3 py-2 border rounded ${errors.proposedFromAllocated ? 'border-red-500' : ''}`}
                    min="0"
                    max={clubData.allocatedRemaining}
                  />
                  {errors.proposedFromAllocated && (
                    <p className="text-red-500 text-sm mt-1">{errors.proposedFromAllocated}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 7: Director Signature */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Additional Approvals</h2>
          
          <div className="flex items-center">
            <input
              type="checkbox"
              id="directorSignature"
              checked={formData.needsDirectorSignature}
              onChange={(e) => setFormData({ ...formData, needsDirectorSignature: e.target.checked })}
              className="mr-2"
            />
            <label htmlFor="directorSignature" className="text-sm">
              Requires Director Signature (for non-consumable items above ₹2 lakhs)
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem('previewDocumentData');
              router.push('/dashboard/student');
            }}
            className="px-6 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePreview}
            className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Preview Document
          </button>
        </div>
      </form>
    </div>
  );
}
