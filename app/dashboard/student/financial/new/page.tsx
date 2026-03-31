'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { sanitizeFormData } from '@/lib/sanitize';

interface Faculty {
  id: string;
  name: string;
  department: string;
}

interface ClubData {
  sponsorBudget: number;
  allocatedBudget: number;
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
  facultySignatures?: Array<{
    facultyId: string;
    designation: string;
    mobileNumber: string;
  }>;
  needsDirectorSignature?: boolean;
  existingFinancial: {
    id: string;
    status: string;
    title: string;
    createdAt: string;
  } | null;
  canCreateFinancial: boolean;
}

type FinancialDocumentSupplierItem = {
  supplierName: string;
  quantity: number | '-';
  rateWithGst: number | '-';
  totalAmount: number;
  remarks?: string;
};

interface FinancialDocumentDetails {
  id: string;
  type: 'FINANCIAL';
  proposalId: string | null;
  metadata?: {
    tenderId?: string;
    tenderRefNo?: string;
    modeOfProcurement?: string;
    supplierItems?: FinancialDocumentSupplierItem[];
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
      facultySignatures?: Array<{
        facultyId: string;
        designation: string;
        mobileNumber: string;
      }>;
      officeUse?: {
        proposedFromSponsor?: number;
        proposedFromAllocated?: number;
      };
      needsDirectorSignature?: boolean;
    };
  };
}

type SupplierFormRow = {
  supplierName: string;
  quantity: string;
  rateWithGst: string;
  totalAmount: number;
  remarks: string;
};

const emptySupplierRow = (): SupplierFormRow => ({
  supplierName: '',
  quantity: '1',
  rateWithGst: '0',
  totalAmount: 0,
  remarks: '',
});

const TENDER_DETAILS_MAX_LENGTH = 30;
const SUPPLIER_TEXT_MAX_LENGTH = 35;
const BILL_PDF_MAX_SIZE = 10 * 1024 * 1024;

const sanitizeTypingText = (value: string, maxLength: number): string =>
  value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/\s*on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '')
    .replace(/(?:javascript|data)\s*:/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/[\r\n\t]/g, ' ')
    .slice(0, maxLength);

const sanitizeTenderInput = (value: string): string =>
  sanitizeTypingText(value, TENDER_DETAILS_MAX_LENGTH);

const sanitizeSupplierInput = (value: string): string =>
  sanitizeTypingText(value, SUPPLIER_TEXT_MAX_LENGTH);

const sanitizeNumericInput = (
  value: string,
  { allowDecimal = false }: { allowDecimal?: boolean } = {},
): string => {
  const sanitized = sanitizeTypingText(value, 30).replace(
    allowDecimal ? /[^0-9.-]/g : /[^0-9-]/g,
    '',
  );
  const digitsOnly = sanitized.replace(/[^0-9]/g, '');
  if (digitsOnly.length === 0 && sanitized.includes('-')) {
    return '-';
  }

  const withoutLeadingDashes = sanitized.replace(/^-+/, '');
  const collapsedDashes = withoutLeadingDashes.replace(/-+/g, '-');

  if (!allowDecimal) {
    return collapsedDashes;
  }

  const withoutExtraDashes = collapsedDashes;
  const [integerPart, ...decimalParts] = withoutExtraDashes.split('.');
  return decimalParts.length > 0
    ? `${integerPart}.${decimalParts.join('')}`
    : withoutExtraDashes;
};

const parseSanitizedNumber = (value: string): number => {
  if (!value.trim()) {
    return 0;
  }

  const parsed = Number(value.replace(/-/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

const isDashPlaceholder = (value: string): boolean => value.trim() === '-';

const toSupplierPayloadItem = (
  item: SupplierFormRow,
): FinancialDocumentSupplierItem => ({
  supplierName: sanitizeSupplierInput(item.supplierName),
  quantity: isDashPlaceholder(item.quantity)
    ? '-'
    : parseSanitizedNumber(item.quantity),
  rateWithGst: isDashPlaceholder(item.rateWithGst)
    ? '-'
    : parseSanitizedNumber(item.rateWithGst),
  totalAmount: item.totalAmount,
  remarks: sanitizeSupplierInput(item.remarks),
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
    needsDirectorSignature: false,
  });
  const [supplierItems, setSupplierItems] = useState<SupplierFormRow[]>([
    emptySupplierRow(),
  ]);
  const [billPdf, setBillPdf] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewError, setPreviewError] = useState('');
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

  const clubQuery = useQuery({
    queryKey: ['student-club'],
    queryFn: () => apiFetch<ClubData>('/student/club'),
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

  const clubBalanceAmount =
    (clubQuery.data?.allocatedBudget || 0) + (clubQuery.data?.sponsorBudget || 0);
  const financialLimit = clubBalanceAmount + (proposalDetails?.estimatedCost || 0);
  const grandTotal = supplierItems.reduce((sum, item) => sum + item.totalAmount, 0);

  const editMetadata = documentQuery.data?.metadata;
  const proposalMetadata = documentQuery.data?.proposal?.metadata;

  const linkedApprovers =
    editMetadata?.facultySignatures?.length
      ? editMetadata.facultySignatures
      : proposalMetadata?.facultySignatures?.length
        ? proposalMetadata.facultySignatures
        : selectedProposal?.facultySignatures || [];
  const facultyNameMap = useMemo(
    () =>
      new Map((facultiesQuery.data || []).map((faculty) => [faculty.id, faculty.name])),
    [facultiesQuery.data],
  );

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (documentQuery.data && !initializedEdit) {
    setInitializedEdit(true);
    setFormData({
      tenderId: sanitizeTenderInput(editMetadata?.tenderId || ''),
      tenderRefNo: sanitizeTenderInput(editMetadata?.tenderRefNo || ''),
      modeOfProcurement: sanitizeTenderInput(
        editMetadata?.modeOfProcurement || '',
      ),
      needsDirectorSignature:
        editMetadata?.needsDirectorSignature ??
        proposalMetadata?.needsDirectorSignature ??
        selectedProposal?.needsDirectorSignature ??
        false,
    });
    setSupplierItems(
      editMetadata?.supplierItems?.length
        ? editMetadata.supplierItems.map((item) => ({
            supplierName: sanitizeSupplierInput(item.supplierName || ''),
            quantity: item.quantity === '-' ? '-' : String(item.quantity ?? 1),
            rateWithGst:
              item.rateWithGst === '-' ? '-' : String(item.rateWithGst ?? 0),
            totalAmount: item.totalAmount || 0,
            remarks: sanitizeSupplierInput(item.remarks || ''),
          }))
        : [emptySupplierRow()],
    );
  }

  const currentProposalId = editId
    ? documentQuery.data?.proposalId || null
    : proposalId;

  const buildPayload = () => {
    const sanitizedFormData = sanitizeFormData({
      tenderId: sanitizeTenderInput(formData.tenderId),
      tenderRefNo: sanitizeTenderInput(formData.tenderRefNo),
      modeOfProcurement: sanitizeTenderInput(formData.modeOfProcurement),
      needsDirectorSignature: formData.needsDirectorSignature,
    });
    const sanitizedSupplierItems = supplierItems.map(toSupplierPayloadItem);

    return {
      documentId: editId || undefined,
      proposalId: currentProposalId,
      tenderId: String(sanitizedFormData.tenderId),
      tenderRefNo: String(sanitizedFormData.tenderRefNo),
      modeOfProcurement: String(sanitizedFormData.modeOfProcurement),
      supplierItems: sanitizedSupplierItems,
      needsDirectorSignature: formData.needsDirectorSignature,
    };
  };

  const validateForm = () => {
    const nextErrors: Record<string, string> = {};

    if (!currentProposalId) nextErrors.proposal = 'Proposal is required.';
    if (!formData.tenderId.trim()) nextErrors.tenderId = 'Tender ID is required.';
    if (!formData.tenderRefNo.trim()) nextErrors.tenderRefNo = 'Tender reference number is required.';
    if (!formData.modeOfProcurement.trim()) nextErrors.modeOfProcurement = 'Mode of procurement is required.';
    if (!billPdf) {
      nextErrors.billPdf = 'Merged bills PDF is required.';
    } else {
      if (billPdf.type !== 'application/pdf') {
        nextErrors.billPdf = 'Only one PDF file is allowed.';
      } else if (billPdf.size > BILL_PDF_MAX_SIZE) {
        nextErrors.billPdf = 'Bills PDF must be 10MB or smaller.';
      }
    }
    if (linkedApprovers.length === 0) {
      nextErrors.linkedApprovers = 'The linked proposal does not contain faculty signatures.';
    }

    supplierItems.forEach((item, index) => {
      if (!item.supplierName.trim()) {
        nextErrors[`supplier_${index}_name`] = `Supplier row ${index + 1}: name is required.`;
      } else if (item.supplierName.length > SUPPLIER_TEXT_MAX_LENGTH) {
        nextErrors[`supplier_${index}_name`] = `Supplier row ${index + 1}: name must be ${SUPPLIER_TEXT_MAX_LENGTH} characters or fewer.`;
      }
      if (!isDashPlaceholder(item.quantity) && parseSanitizedNumber(item.quantity) <= 0) {
        nextErrors[`supplier_${index}_quantity`] = `Supplier row ${index + 1}: quantity must be greater than 0.`;
      }
      if (!isDashPlaceholder(item.rateWithGst) && parseSanitizedNumber(item.rateWithGst) < 0) {
        nextErrors[`supplier_${index}_rate`] = `Supplier row ${index + 1}: quoted rate cannot be negative.`;
      }
      if (item.totalAmount <= 0) {
        nextErrors[`supplier_${index}_total`] = `Supplier row ${index + 1}: total amount must be greater than 0.`;
      } else if (item.totalAmount > financialLimit) {
        nextErrors[`supplier_${index}_total`] = `Supplier row ${index + 1}: total amount cannot exceed Rs ${financialLimit.toLocaleString('en-IN')}.`;
      }
      if (item.remarks.length > SUPPLIER_TEXT_MAX_LENGTH) {
        nextErrors[`supplier_${index}_remarks`] = `Supplier row ${index + 1}: remarks must be ${SUPPLIER_TEXT_MAX_LENGTH} characters or fewer.`;
      }
    });

    if (grandTotal > financialLimit) {
      nextErrors.supplierGrandTotal = `Grand total cannot exceed Rs ${financialLimit.toLocaleString('en-IN')} (club balance + linked proposal estimated cost).`;
    }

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
        const errorText = await response.text();
        let message = 'Failed to generate preview';

        if (errorText) {
          try {
            const parsed = JSON.parse(errorText) as { message?: string };
            message = parsed.message || message;
          } catch {
            message = errorText;
          }
        }

        throw new Error(message);
      }

      return response.blob();
    },
    onSuccess: (blob) => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewError('');
      setPreviewUrl(URL.createObjectURL(blob));
    },
    onError: (error: Error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : error.message || 'Failed to generate preview.';
      setPreviewError(message);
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
    field: keyof SupplierFormRow,
    value: string | number,
  ) => {
    setSupplierItems((prev) =>
      prev.map((item, currentIndex) =>
        currentIndex === index
          ? {
              ...item,
              [field]:
                field === 'supplierName' || field === 'remarks'
                  ? sanitizeSupplierInput(String(value))
                  : field === 'quantity'
                    ? sanitizeNumericInput(String(value))
                    : field === 'rateWithGst'
                      ? sanitizeNumericInput(String(value), {
                          allowDecimal: true,
                        })
                  : value,
            }
          : item,
      ),
    );
  };

  const removeSupplierRow = (index: number) => {
    setSupplierItems((prev) =>
      prev.length === 1 ? prev : prev.filter((_, currentIndex) => currentIndex !== index),
    );
  };

  const handlePreview = () => {
    if (!validateForm()) return;
    setPreviewError('');
    previewMutation.mutate();
  };

  const handleSaveDraft = () => {
    if (!validateForm()) return;
    saveDraftMutation.mutate();
  };

  const handleBillPdfChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    const nextErrors = { ...errors };

    if (!files || files.length === 0) {
      setBillPdf(null);
      delete nextErrors.billPdf;
      setErrors(nextErrors);
      return;
    }

    if (files.length > 1) {
      setBillPdf(null);
      nextErrors.billPdf = 'Upload only one PDF file.';
      event.target.value = '';
      setErrors(nextErrors);
      return;
    }

    const file = files[0];
    if (file.type !== 'application/pdf') {
      setBillPdf(null);
      nextErrors.billPdf = 'Only PDF files are allowed.';
      event.target.value = '';
      setErrors(nextErrors);
      return;
    }

    if (file.size > BILL_PDF_MAX_SIZE) {
      setBillPdf(null);
      nextErrors.billPdf = 'Bills PDF must be 10MB or smaller.';
      event.target.value = '';
      setErrors(nextErrors);
      return;
    }

    setBillPdf(file);
    delete nextErrors.billPdf;
    setErrors(nextErrors);
  };

  if (
    proposalsQuery.isLoading ||
    facultiesQuery.isLoading ||
    clubQuery.isLoading ||
    documentQuery.isLoading
  ) {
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
            Proposal signatures are linked automatically. You can still decide whether the financial approval PDF should include the director signature placeholder.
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
              <input value={formData.tenderId} maxLength={TENDER_DETAILS_MAX_LENGTH} onChange={(event) => setFormData((prev) => ({ ...prev, tenderId: sanitizeTenderInput(event.target.value) }))} placeholder="Tender ID" className={`rounded-lg border px-3 py-2 ${errors.tenderId ? 'border-red-500' : 'border-gray-300'}`} />
              <input value={formData.tenderRefNo} maxLength={TENDER_DETAILS_MAX_LENGTH} onChange={(event) => setFormData((prev) => ({ ...prev, tenderRefNo: sanitizeTenderInput(event.target.value) }))} placeholder="Tender Ref No" className={`rounded-lg border px-3 py-2 ${errors.tenderRefNo ? 'border-red-500' : 'border-gray-300'}`} />
            </div>
            <input value={formData.modeOfProcurement} maxLength={TENDER_DETAILS_MAX_LENGTH} onChange={(event) => setFormData((prev) => ({ ...prev, modeOfProcurement: sanitizeTenderInput(event.target.value) }))} placeholder="Mode of Procurement" className={`mt-4 w-full rounded-lg border px-3 py-2 ${errors.modeOfProcurement ? 'border-red-500' : 'border-gray-300'}`} />
            <p className="mt-2 text-xs text-gray-500">
              Max {TENDER_DETAILS_MAX_LENGTH} characters per field.
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Linked Approval Chain</h2>
            <p className="mt-2 text-sm text-gray-600">
              Faculty approvers and office signatures are inherited from the linked proposal automatically.
            </p>
            <div className="mt-4 space-y-3">
              {linkedApprovers.map((faculty, index) => (
                <div key={`${faculty.facultyId}-${index}`} className="rounded-xl border border-gray-200 p-4">
                  <p className="text-sm font-medium text-gray-900">Faculty {index + 1}</p>
                  <p className="mt-1 text-base font-semibold text-gray-900">
                    {facultyNameMap.get(faculty.facultyId) || faculty.facultyId}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">Designation: {faculty.designation}</p>
                  <p className="text-sm text-gray-600">Mobile: {faculty.mobileNumber}</p>
                </div>
              ))}
              {linkedApprovers.length === 0 && (
                <p className="text-sm text-red-600">
                  No linked faculty signatures were found on the selected proposal.
                </p>
              )}
            </div>
            {errors.linkedApprovers && (
              <p className="mt-3 text-sm text-red-600">{errors.linkedApprovers}</p>
            )}
            <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
              Office approvals included in workflow: Chairman F&amp;SW, Associate Dean SW, Dean SW.
            </div>
            <label className="mt-4 flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={formData.needsDirectorSignature}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    needsDirectorSignature: event.target.checked,
                  }))
                }
                className="mt-1"
              />
              <span>
                Add director signature placeholder in the financial approval PDF.
              </span>
            </label>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Supplier Table</h2>
              <button type="button" onClick={addSupplierRow} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700">Add Row</button>
            </div>
            <div className="mt-4 space-y-4">
              {supplierItems.map((item, index) => (
                <div key={index} className="rounded-xl border border-gray-200 p-4">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-900">
                      Supplier {index + 1}
                    </h3>
                    {supplierItems.length > 1 && (
                      <button type="button" onClick={() => removeSupplierRow(index)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Remove Row</button>
                    )}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-2 text-sm text-gray-700">
                      <span className="font-medium">Supplier Name</span>
                      <input value={item.supplierName} maxLength={SUPPLIER_TEXT_MAX_LENGTH} onChange={(event) => updateSupplierRow(index, 'supplierName', event.target.value)} placeholder="Enter supplier name" className={`w-full rounded-lg border px-3 py-2 ${errors[`supplier_${index}_name`] ? 'border-red-500' : 'border-gray-300'}`} />
                      {errors[`supplier_${index}_name`] && <p className="text-sm text-red-600">{errors[`supplier_${index}_name`]}</p>}
                    </label>
                    <label className="space-y-2 text-sm text-gray-700">
                      <span className="font-medium">Remarks</span>
                      <input value={item.remarks} maxLength={SUPPLIER_TEXT_MAX_LENGTH} onChange={(event) => updateSupplierRow(index, 'remarks', event.target.value)} placeholder="Optional remarks" className={`w-full rounded-lg border px-3 py-2 ${errors[`supplier_${index}_remarks`] ? 'border-red-500' : 'border-gray-300'}`} />
                      {errors[`supplier_${index}_remarks`] && <p className="text-sm text-red-600">{errors[`supplier_${index}_remarks`]}</p>}
                    </label>

                    <label className="space-y-2 text-sm text-gray-700">
                      <span className="font-medium">Quantity</span>
                      <input type="text" inputMode="numeric" value={item.quantity} onChange={(event) => updateSupplierRow(index, 'quantity', event.target.value)} placeholder="Example: 1-000" className={`w-full rounded-lg border px-3 py-2 ${errors[`supplier_${index}_quantity`] ? 'border-red-500' : 'border-gray-300'}`} />
                      <p className="text-xs text-gray-500">
                        Digits and dashes allowed, or enter `-` alone.
                      </p>
                      {errors[`supplier_${index}_quantity`] && <p className="text-sm text-red-600">{errors[`supplier_${index}_quantity`]}</p>}
                    </label>
                    <label className="space-y-2 text-sm text-gray-700">
                      <span className="font-medium">Rate with GST</span>
                      <input type="text" inputMode="decimal" value={item.rateWithGst} onChange={(event) => updateSupplierRow(index, 'rateWithGst', event.target.value)} placeholder="Example: 12-500.50" className={`w-full rounded-lg border px-3 py-2 ${errors[`supplier_${index}_rate`] ? 'border-red-500' : 'border-gray-300'}`} />
                      <p className="text-xs text-gray-500">
                        Digits, one decimal point, and dashes allowed, or enter `-` alone.
                      </p>
                      {errors[`supplier_${index}_rate`] && <p className="text-sm text-red-600">{errors[`supplier_${index}_rate`]}</p>}
                    </label>
                    <label className="space-y-2 text-sm text-gray-700 md:col-span-2">
                      <span className="font-medium">Total Amount</span>
                      <input type="number" min="0" value={item.totalAmount} onChange={(event) => updateSupplierRow(index, 'totalAmount', Number(event.target.value) || 0)} className={`w-full rounded-lg border px-3 py-2 ${errors[`supplier_${index}_total`] || item.totalAmount > financialLimit ? 'border-red-500' : 'border-gray-300'}`} />
                      {item.totalAmount > financialLimit && (
                        <p className="text-sm text-red-600">
                          Exceeds max allowed by Rs {(item.totalAmount - financialLimit).toLocaleString('en-IN')}.
                        </p>
                      )}
                      {item.totalAmount > 0 && item.totalAmount <= financialLimit && (
                        <p className="text-xs text-gray-500">
                          Remaining before limit: Rs {(financialLimit - item.totalAmount).toLocaleString('en-IN')}
                        </p>
                      )}
                      {errors[`supplier_${index}_total`] && <p className="text-sm text-red-600">{errors[`supplier_${index}_total`]}</p>}
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg bg-gray-100 p-3 text-sm font-medium">
              <p>Grand Total: Rs {grandTotal.toLocaleString('en-IN')}</p>
              <p className="mt-1 text-xs text-gray-600">
                Max allowed: Rs {financialLimit.toLocaleString('en-IN')} (club balance + linked proposal estimated cost)
              </p>
            </div>
            {errors.supplierGrandTotal && <p className="mt-2 text-sm text-red-600">{errors.supplierGrandTotal}</p>}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Bill Annexure</h2>
            <input type="file" accept="application/pdf,.pdf" onChange={handleBillPdfChange} className="mt-4 block w-full rounded-lg border border-gray-300 px-3 py-2" />
            <p className="mt-2 text-xs text-gray-500">
              Upload exactly one PDF file, maximum 10MB.
            </p>
            {billPdf && <p className="mt-2 text-sm text-gray-600">Selected: {billPdf.name}</p>}
            {errors.billPdf && <p className="mt-2 text-sm text-red-600">{errors.billPdf}</p>}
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
          {previewError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {previewError}
            </div>
          )}
          {previewUrl ? (
            <iframe key={previewUrl} src={previewUrl} title="Financial preview" className="h-[900px] w-full rounded-xl border" />
          ) : previewMutation.isPending ? (
            <div className="flex h-[900px] items-center justify-center rounded-xl border border-dashed border-blue-300 bg-blue-50 px-6 text-center text-blue-700">
              Generating your financial approval preview...
            </div>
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
