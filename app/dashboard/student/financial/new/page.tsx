'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

interface Faculty {
  id: string;
  name: string;
  department: string;
}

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

interface FinancialDocumentDetails {
  id: string;
  type: 'FINANCIAL';
  proposalId: string | null;
  metadata?: {
    tenderId?: string;
    tenderRefNo?: string;
    modeOfProcurement?: string;
    supplierItems?: Array<{
      supplierName: string;
      quantity: number;
      rateWithGst: number;
      totalAmount: number;
      remarks?: string;
    }>;
    studentSignature?: {
      name?: string;
      rollNo?: string;
      branch?: string;
      mobileNo?: string;
    };
    facultySignatures?: Array<{
      facultyId: string;
      designation: string;
      mobileNumber: string;
    }>;
    needsDirectorSignature?: boolean;
  };
  proposal?: {
    id: string;
    title: string;
    metadata?: {
      documentNumber?: string;
      chapterCode?: string;
      eventTitle?: string;
      studentSignature?: {
        name?: string;
        rollNo?: string;
        branch?: string;
        mobileNo?: string;
      };
      facultySignatures?: Array<{
        facultyId: string;
        designation: string;
        mobileNumber: string;
      }>;
      officeUse?: {
        proposedFromSponsor?: number;
        proposedFromAllocated?: number;
      };
    };
  };
}

type SupplierRow = {
  supplierName: string;
  quantity: number;
  rateWithGst: number;
  totalAmount: number;
  remarks: string;
};

type FacultyRow = {
  facultyId: string;
  designation: string;
  mobileNumber: string;
};

const emptySupplierRow = (): SupplierRow => ({
  supplierName: '',
  quantity: 1,
  rateWithGst: 0,
  totalAmount: 0,
  remarks: '',
});

export default function FinancialDocumentNewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const proposalId = searchParams.get('proposal');
  const editId = searchParams.get('edit');

  useAuth({ required: true, allowedRoles: ['STUDENT_HEAD'] });

  const [formData, setFormData] = useState({
    tenderId: '',
    tenderRefNo: '',
    modeOfProcurement: '',
    studentName: '',
    studentRollNo: '',
    studentBranch: '',
    studentMobileNo: '',
    needsDirectorSignature: false,
  });
  const [supplierItems, setSupplierItems] = useState<SupplierRow[]>([
    emptySupplierRow(),
  ]);
  const [selectedFaculties, setSelectedFaculties] = useState<FacultyRow[]>([]);
  const [billPdf, setBillPdf] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [initializedEdit, setInitializedEdit] = useState(false);

  const proposalsQuery = useQuery({
    queryKey: ['student-financial-proposals'],
    queryFn: () => apiFetch<EligibleProposal[]>('/student/financial/proposals'),
  });

  const facultiesQuery = useQuery({
    queryKey: ['faculties'],
    queryFn: () => apiFetch<Faculty[]>('/public/faculties'),
  });

  const documentQuery = useQuery({
    queryKey: ['student-financial-document', editId],
    queryFn: () =>
      apiFetch<FinancialDocumentDetails>(`/student/documents/${editId}`),
    enabled: !!editId,
  });

  const selectedProposal = useMemo(() => {
    const currentProposalId = editId
      ? documentQuery.data?.proposalId || null
      : proposalId;
    return (
      proposalsQuery.data?.find((proposal) => proposal.id === currentProposalId) ||
      null
    );
  }, [documentQuery.data?.proposalId, editId, proposalId, proposalsQuery.data]);

  const proposalDetails = useMemo(() => {
    if (editId && documentQuery.data?.proposal?.metadata) {
      const proposalMetadata = documentQuery.data.proposal.metadata;
      return {
        id: documentQuery.data.proposal.id,
        documentNumber: proposalMetadata.documentNumber || '',
        eventTitle: proposalMetadata.eventTitle || documentQuery.data.proposal.title,
        chapterCode: proposalMetadata.chapterCode || '',
        estimatedCost:
          Number(proposalMetadata.officeUse?.proposedFromSponsor || 0) +
          Number(proposalMetadata.officeUse?.proposedFromAllocated || 0),
      };
    }

    if (!selectedProposal) return null;

    return {
      id: selectedProposal.id,
      documentNumber: selectedProposal.documentNumber,
      eventTitle: selectedProposal.eventTitle,
      chapterCode: selectedProposal.chapterCode,
      estimatedCost: selectedProposal.estimatedCost,
    };
  }, [documentQuery.data, editId, selectedProposal]);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const editMetadata = documentQuery.data?.metadata;
  const proposalMetadata = documentQuery.data?.proposal?.metadata;

  if (documentQuery.data && !initializedEdit) {
    setInitializedEdit(true);
    setFormData({
      tenderId: editMetadata?.tenderId || '',
      tenderRefNo: editMetadata?.tenderRefNo || '',
      modeOfProcurement: editMetadata?.modeOfProcurement || '',
      studentName:
        editMetadata?.studentSignature?.name ||
        proposalMetadata?.studentSignature?.name ||
        '',
      studentRollNo:
        editMetadata?.studentSignature?.rollNo ||
        proposalMetadata?.studentSignature?.rollNo ||
        '',
      studentBranch:
        editMetadata?.studentSignature?.branch ||
        proposalMetadata?.studentSignature?.branch ||
        '',
      studentMobileNo:
        editMetadata?.studentSignature?.mobileNo ||
        proposalMetadata?.studentSignature?.mobileNo ||
        '',
      needsDirectorSignature: editMetadata?.needsDirectorSignature || false,
    });
    setSupplierItems(
      editMetadata?.supplierItems?.length
        ? editMetadata.supplierItems.map((item) => ({
            supplierName: item.supplierName || '',
            quantity: item.quantity || 1,
            rateWithGst: item.rateWithGst || 0,
            totalAmount: item.totalAmount || 0,
            remarks: item.remarks || '',
          }))
        : [emptySupplierRow()],
    );
    setSelectedFaculties(
      editMetadata?.facultySignatures?.length
        ? editMetadata.facultySignatures
        : proposalMetadata?.facultySignatures || [],
    );
  }

  const currentProposalId = editId
    ? documentQuery.data?.proposalId || null
    : proposalId;

  const buildPayload = () => ({
    proposalId: currentProposalId,
    tenderId: formData.tenderId,
    tenderRefNo: formData.tenderRefNo,
    modeOfProcurement: formData.modeOfProcurement,
    supplierItems,
    studentSignature: {
      name: formData.studentName,
      rollNo: formData.studentRollNo,
      branch: formData.studentBranch,
      mobileNo: formData.studentMobileNo,
    },
    facultySignatures: selectedFaculties,
    needsDirectorSignature: formData.needsDirectorSignature,
  });

  const validateForm = () => {
    const nextErrors: Record<string, string> = {};

    if (!currentProposalId) nextErrors.proposal = 'Proposal is required.';
    if (!formData.tenderId.trim()) nextErrors.tenderId = 'Tender ID is required.';
    if (!formData.tenderRefNo.trim()) nextErrors.tenderRefNo = 'Tender reference number is required.';
    if (!formData.modeOfProcurement.trim()) nextErrors.modeOfProcurement = 'Mode of procurement is required.';
    if (!formData.studentName.trim()) nextErrors.studentName = 'Student name is required.';
    if (!formData.studentRollNo.trim()) nextErrors.studentRollNo = 'Roll number is required.';
    if (!formData.studentBranch.trim()) nextErrors.studentBranch = 'Branch is required.';
    if (!/^\d{10}$/.test(formData.studentMobileNo)) {
      nextErrors.studentMobileNo = 'Student mobile number must be exactly 10 digits.';
    }
    if (!billPdf) {
      nextErrors.billPdf = 'Merged bills PDF is required.';
    }

    supplierItems.forEach((item, index) => {
      if (!item.supplierName.trim()) {
        nextErrors[`supplier_${index}_name`] = `Supplier row ${index + 1}: name is required.`;
      }
      if (item.quantity <= 0) {
        nextErrors[`supplier_${index}_quantity`] = `Supplier row ${index + 1}: quantity must be greater than 0.`;
      }
      if (item.totalAmount <= 0) {
        nextErrors[`supplier_${index}_total`] = `Supplier row ${index + 1}: total amount must be greater than 0.`;
      }
    });

    if (selectedFaculties.length === 0) {
      nextErrors.faculty = 'At least one faculty approver is required.';
    }

    selectedFaculties.forEach((faculty, index) => {
      if (!faculty.facultyId) {
        nextErrors[`faculty_${index}_id`] = `Faculty ${index + 1}: select a faculty member.`;
      }
      if (!faculty.designation.trim()) {
        nextErrors[`faculty_${index}_designation`] = `Faculty ${index + 1}: designation is required.`;
      }
      if (!/^\d{10}$/.test(faculty.mobileNumber)) {
        nextErrors[`faculty_${index}_mobile`] = `Faculty ${index + 1}: mobile number must be exactly 10 digits.`;
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const createMultipartPayload = () => {
    const multipart = new FormData();
    multipart.append('payload', JSON.stringify(buildPayload()));
    if (billPdf) {
      multipart.append('billsPdf', billPdf);
    }
    return multipart;
  };

  const previewMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/student/financial/preview`,
        {
          method: 'POST',
          credentials: 'include',
          body: createMultipartPayload(),
        },
      );

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Failed to generate preview');
      }

      return response.blob();
    },
    onSuccess: (blob) => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(URL.createObjectURL(blob));
    },
  });

  const saveDraftMutation = useMutation({
    mutationFn: () => {
      const path = editId
        ? `/student/financial/documents/${editId}`
        : '/student/financial/documents';
      return apiFetch<{ document: { id: string } }>(path, {
        method: editId ? 'PATCH' : 'POST',
        body: createMultipartPayload(),
      });
    },
    onSuccess: (data) => {
      router.push(`/dashboard/student/documents/${data.document.id}`);
    },
    onError: (error: Error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Failed to save financial document draft.';
      alert(message);
    },
  });

  const addSupplierRow = () => {
    setSupplierItems((prev) => [...prev, emptySupplierRow()]);
  };

  const updateSupplierRow = (
    index: number,
    field: keyof SupplierRow,
    value: string | number,
  ) => {
    setSupplierItems((prev) =>
      prev.map((item, currentIndex) =>
        currentIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const removeSupplierRow = (index: number) => {
    setSupplierItems((prev) =>
      prev.length === 1 ? prev : prev.filter((_, currentIndex) => currentIndex !== index),
    );
  };

  const addFaculty = () => {
    setSelectedFaculties((prev) => [
      ...prev,
      { facultyId: '', designation: '', mobileNumber: '' },
    ]);
  };

  const updateFaculty = (
    index: number,
    field: keyof FacultyRow,
    value: string,
  ) => {
    setSelectedFaculties((prev) =>
      prev.map((faculty, currentIndex) =>
        currentIndex === index ? { ...faculty, [field]: value } : faculty,
      ),
    );
  };

  const removeFaculty = (index: number) => {
    setSelectedFaculties((prev) => prev.filter((_, currentIndex) => currentIndex !== index));
  };

  const handlePreview = () => {
    if (!validateForm()) return;
    previewMutation.mutate();
  };

  const handleSaveDraft = () => {
    if (!validateForm()) return;
    saveDraftMutation.mutate();
  };

  if (proposalsQuery.isLoading || facultiesQuery.isLoading || documentQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-black">
        Loading financial document form...
      </div>
    );
  }

  if (!proposalId && !editId) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-black">
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-6">
          <p className="font-medium text-yellow-900">
            Choose an eligible proposal from the financial documents page first.
          </p>
          <button
            onClick={() => router.push('/dashboard/student/financial')}
            className="mt-4 rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600"
          >
            Go to Financial Documents
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6 text-black">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            {editId ? 'Edit Financial Approval Draft' : 'Create Financial Approval'}
          </h1>
          <p className="mt-2 text-gray-600">
            Proposal data is linked automatically. Upload the merged bills PDF whenever you preview or save this draft.
          </p>
        </div>
        <button
          onClick={() => router.push('/dashboard/student/financial')}
          className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
        >
          Back
        </button>
      </div>

      {Object.keys(errors).length > 0 && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="font-medium text-red-800">Please fix the highlighted fields before continuing.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Linked Proposal</h2>
            <div className="mt-4 grid gap-3 text-sm text-gray-700 md:grid-cols-2">
              <div>
                <p className="text-gray-500">Proposal No.</p>
                <p className="font-medium">{proposalDetails?.documentNumber || 'Not available'}</p>
              </div>
              <div>
                <p className="text-gray-500">Event Title</p>
                <p className="font-medium">{proposalDetails?.eventTitle || 'Not available'}</p>
              </div>
              <div>
                <p className="text-gray-500">Budget Head</p>
                <p className="font-medium">{proposalDetails?.chapterCode || 'Not available'}</p>
              </div>
              <div>
                <p className="text-gray-500">Estimated Cost</p>
                <p className="font-medium">
                  Rs {(proposalDetails?.estimatedCost || 0).toLocaleString('en-IN')}
                </p>
              </div>
            </div>
            {errors.proposal && <p className="mt-3 text-sm text-red-600">{errors.proposal}</p>}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Tender Details</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <input value={formData.tenderId} onChange={(event) => setFormData((prev) => ({ ...prev, tenderId: event.target.value }))} placeholder="Tender ID" className={`rounded-lg border px-3 py-2 ${errors.tenderId ? 'border-red-500' : 'border-gray-300'}`} />
              <input value={formData.tenderRefNo} onChange={(event) => setFormData((prev) => ({ ...prev, tenderRefNo: event.target.value }))} placeholder="Tender Ref No" className={`rounded-lg border px-3 py-2 ${errors.tenderRefNo ? 'border-red-500' : 'border-gray-300'}`} />
            </div>
            <input value={formData.modeOfProcurement} onChange={(event) => setFormData((prev) => ({ ...prev, modeOfProcurement: event.target.value }))} placeholder="Mode of Procurement" className={`mt-4 w-full rounded-lg border px-3 py-2 ${errors.modeOfProcurement ? 'border-red-500' : 'border-gray-300'}`} />
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Supplier Table</h2>
              <button type="button" onClick={addSupplierRow} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700">Add Row</button>
            </div>
            <div className="mt-4 space-y-4">
              {supplierItems.map((item, index) => (
                <div key={index} className="rounded-xl border border-gray-200 p-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <input value={item.supplierName} onChange={(event) => updateSupplierRow(index, 'supplierName', event.target.value)} placeholder="Supplier Name" className={`rounded-lg border px-3 py-2 ${errors[`supplier_${index}_name`] ? 'border-red-500' : 'border-gray-300'}`} />
                    <input value={item.remarks} onChange={(event) => updateSupplierRow(index, 'remarks', event.target.value)} placeholder="Remarks" className="rounded-lg border border-gray-300 px-3 py-2" />
                    <input type="number" min="1" value={item.quantity} onChange={(event) => updateSupplierRow(index, 'quantity', Number(event.target.value) || 0)} placeholder="Quantity" className={`rounded-lg border px-3 py-2 ${errors[`supplier_${index}_quantity`] ? 'border-red-500' : 'border-gray-300'}`} />
                    <input type="number" min="0" value={item.rateWithGst} onChange={(event) => updateSupplierRow(index, 'rateWithGst', Number(event.target.value) || 0)} placeholder="Rate with GST" className="rounded-lg border border-gray-300 px-3 py-2" />
                    <input type="number" min="0" value={item.totalAmount} onChange={(event) => updateSupplierRow(index, 'totalAmount', Number(event.target.value) || 0)} placeholder="Total Amount" className={`rounded-lg border px-3 py-2 ${errors[`supplier_${index}_total`] ? 'border-red-500' : 'border-gray-300'}`} />
                  </div>
                  {supplierItems.length > 1 && (
                    <button type="button" onClick={() => removeSupplierRow(index)} className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Remove Row</button>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg bg-gray-100 p-3 text-sm font-medium">
              Grand Total: Rs {supplierItems.reduce((sum, item) => sum + item.totalAmount, 0).toLocaleString('en-IN')}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Student Head Details</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <input value={formData.studentName} onChange={(event) => setFormData((prev) => ({ ...prev, studentName: event.target.value }))} placeholder="Name" className={`rounded-lg border px-3 py-2 ${errors.studentName ? 'border-red-500' : 'border-gray-300'}`} />
              <input value={formData.studentRollNo} onChange={(event) => setFormData((prev) => ({ ...prev, studentRollNo: event.target.value }))} placeholder="Roll No" className={`rounded-lg border px-3 py-2 ${errors.studentRollNo ? 'border-red-500' : 'border-gray-300'}`} />
              <input value={formData.studentBranch} onChange={(event) => setFormData((prev) => ({ ...prev, studentBranch: event.target.value }))} placeholder="Branch" className={`rounded-lg border px-3 py-2 ${errors.studentBranch ? 'border-red-500' : 'border-gray-300'}`} />
              <input value={formData.studentMobileNo} onChange={(event) => setFormData((prev) => ({ ...prev, studentMobileNo: event.target.value.replace(/\D/g, '').slice(0, 10) }))} placeholder="Mobile No" className={`rounded-lg border px-3 py-2 ${errors.studentMobileNo ? 'border-red-500' : 'border-gray-300'}`} />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Faculty Signatures</h2>
              <button type="button" onClick={addFaculty} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Add Faculty</button>
            </div>
            {errors.faculty && <p className="mt-3 text-sm text-red-600">{errors.faculty}</p>}
            <div className="mt-4 space-y-4">
              {selectedFaculties.map((faculty, index) => {
                const availableFaculties = facultiesQuery.data?.filter((item) => !selectedFaculties.some((selected, selectedIndex) => selectedIndex !== index && selected.facultyId === item.id)) || [];
                return (
                  <div key={index} className="rounded-xl border border-gray-200 p-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      <select value={faculty.facultyId} onChange={(event) => updateFaculty(index, 'facultyId', event.target.value)} className={`rounded-lg border px-3 py-2 ${errors[`faculty_${index}_id`] ? 'border-red-500' : 'border-gray-300'}`}>
                        <option value="">Select faculty</option>
                        {availableFaculties.map((item) => <option key={item.id} value={item.id}>{item.name} - {item.department}</option>)}
                      </select>
                      <input value={faculty.designation} onChange={(event) => updateFaculty(index, 'designation', event.target.value)} placeholder="Designation" className={`rounded-lg border px-3 py-2 ${errors[`faculty_${index}_designation`] ? 'border-red-500' : 'border-gray-300'}`} />
                      <input value={faculty.mobileNumber} onChange={(event) => updateFaculty(index, 'mobileNumber', event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Mobile Number" className={`rounded-lg border px-3 py-2 ${errors[`faculty_${index}_mobile`] ? 'border-red-500' : 'border-gray-300'}`} />
                    </div>
                    <button type="button" onClick={() => removeFaculty(index)} className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Remove Faculty</button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Bill Annexure</h2>
            <input type="file" accept="application/pdf" onChange={(event) => setBillPdf(event.target.files?.[0] || null)} className="mt-4 block w-full rounded-lg border border-gray-300 px-3 py-2" />
            {billPdf && <p className="mt-2 text-sm text-gray-600">Selected: {billPdf.name}</p>}
            {errors.billPdf && <p className="mt-2 text-sm text-red-600">{errors.billPdf}</p>}
            <label className="mt-6 flex items-center gap-3 text-sm text-gray-700">
              <input type="checkbox" checked={formData.needsDirectorSignature} onChange={(event) => setFormData((prev) => ({ ...prev, needsDirectorSignature: event.target.checked }))} />
              Requires Director Signature (physical only)
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={handlePreview} disabled={previewMutation.isPending || saveDraftMutation.isPending} className="rounded-lg bg-gray-700 px-5 py-3 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50">
              {previewMutation.isPending ? 'Generating Preview...' : 'Preview PDF'}
            </button>
            <button type="button" onClick={handleSaveDraft} disabled={previewMutation.isPending || saveDraftMutation.isPending} className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
              {saveDraftMutation.isPending ? 'Saving Draft...' : 'Save to Draft'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-4 text-xl font-semibold">Preview</h2>
          {previewUrl ? (
            <iframe src={previewUrl} title="Financial preview" className="h-[900px] w-full rounded-xl border" />
          ) : (
            <div className="flex h-[900px] items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-6 text-center text-gray-500">
              Preview the generated financial approval PDF here after you fill the form and upload the merged bills PDF.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
