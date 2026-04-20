'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Club = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  sponsorBudget: number;
  allocatedBudget: number;
  allocatedSpent: number;
  lockedSponsor: number;
  lockedAllocated: number;
};

type ClubsResponse = { clubs: Club[]; total: number; limit: number; offset: number };
type EditMode = 'none' | 'dean' | 'office-clerk';
type ClubsTableProps = { editMode?: EditMode };
type BudgetForm = { sponsorBudget: string; allocatedBudget: string; allocatedSpent: string; remark: string };
type ConfirmData = {
  clubId: string;
  clubName: string;
  sponsorBudget: number;
  allocatedBudget: number;
  allocatedSpent: number;
  remark: string;
  willResetSpent: boolean;
};

const ITEMS_PER_PAGE = 10;

const money = (value: number) => `Rs ${value.toLocaleString('en-IN')}`;
const pageNumbers = (currentPage: number, totalPages: number) => {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
  if (currentPage <= 3) return [1, 2, 3, 4, '...', totalPages];
  if (currentPage >= totalPages - 2) return [1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
};

export default function ClubsTable({ editMode = 'none' }: ClubsTableProps) {
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState(1);
  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const [form, setForm] = useState<BudgetForm>({
    sponsorBudget: '',
    allocatedBudget: '',
    allocatedSpent: '',
    remark: '',
  });
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmData, setConfirmData] = useState<ConfirmData | null>(null);

  const isDeanEditor = editMode === 'dean';
  const isOfficeClerkEditor = editMode === 'office-clerk';
  const canEdit = editMode !== 'none';

  const { data, isLoading } = useQuery({
    queryKey: ['office', 'clubs', currentPage],
    queryFn: () => {
      const offset = (currentPage - 1) * ITEMS_PER_PAGE;
      return apiFetch<ClubsResponse>(`/office/clubs?limit=${ITEMS_PER_PAGE}&offset=${offset}`);
    },
  });

  const updateBudgetMutation = useMutation({
    mutationFn: async (payload: ConfirmData) => {
      const body = isDeanEditor
        ? {
            allocatedBudget: payload.allocatedBudget,
          }
        : {
            sponsorBudget: payload.sponsorBudget,
            allocatedSpent: payload.allocatedSpent,
            remark: payload.remark,
          };

      return apiFetch<{ message: string }>(`/office/clubs/${payload.clubId}/budget`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['office', 'clubs'] });
      queryClient.invalidateQueries({ queryKey: ['office', 'club-budget-audits'] });
      setEditingClub(null);
      setShowConfirmDialog(false);
      setConfirmData(null);
      setForm({ sponsorBudget: '', allocatedBudget: '', allocatedSpent: '', remark: '' });
      alert(response.message || 'Budget updated successfully.');
    },
    onError: (error: Error) => alert(`Error: ${error.message}`),
  });

  const clubs = data?.clubs || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);

  const setField = (field: keyof BudgetForm, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const num = (value: string) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const startEditing = (club: Club) => {
    setEditingClub(club);
    setForm({
      sponsorBudget: String(Number(club.sponsorBudget)),
      allocatedBudget: String(Number(club.allocatedBudget)),
      allocatedSpent: String(Number(club.allocatedSpent)),
      remark: '',
    });
  };

  const stopEditing = () => {
    setEditingClub(null);
    setForm({ sponsorBudget: '', allocatedBudget: '', allocatedSpent: '', remark: '' });
    setConfirmData(null);
    setShowConfirmDialog(false);
  };

  const preview = (club: Club) => {
    const isEditing = editingClub?.id === club.id;
    const sponsorBudget = isEditing ? num(form.sponsorBudget) : Number(club.sponsorBudget);
    const allocatedBudget = isEditing ? num(form.allocatedBudget) : Number(club.allocatedBudget);
    const allocatedSpent = isEditing
      ? isDeanEditor && Number(club.allocatedBudget) !== num(form.allocatedBudget)
        ? 0
        : num(form.allocatedSpent)
      : Number(club.allocatedSpent);
    const allocatedRemaining = allocatedBudget - allocatedSpent - Number(club.lockedAllocated);
    return {
      sponsorBudget,
      allocatedBudget,
      allocatedSpent,
      allocatedRemaining,
      totalAvailable: sponsorBudget - Number(club.lockedSponsor) + allocatedRemaining,
    };
  };

  const handleSaveClick = () => {
    if (!editingClub) return;
    const sponsorBudget = num(form.sponsorBudget);
    const allocatedBudget = num(form.allocatedBudget);
    const allocatedSpent = isDeanEditor ? 0 : num(form.allocatedSpent);
    if ([sponsorBudget, allocatedBudget, allocatedSpent].some(Number.isNaN)) {
      alert('Please enter valid numeric budget values.');
      return;
    }
    if (sponsorBudget < 0 || allocatedBudget < 0 || allocatedSpent < 0) {
      alert('Budget values cannot be negative.');
      return;
    }
    setConfirmData({
      clubId: editingClub.id,
      clubName: editingClub.name,
      sponsorBudget: isDeanEditor ? Number(editingClub.sponsorBudget) : sponsorBudget,
      allocatedBudget: isDeanEditor ? allocatedBudget : Number(editingClub.allocatedBudget),
      allocatedSpent,
      remark: '',
      willResetSpent: isDeanEditor && Number(editingClub.allocatedBudget) !== allocatedBudget && Number(editingClub.allocatedSpent) > 0,
    });
    setShowConfirmDialog(true);
  };

  if (isLoading) {
    return <div className="flex items-center justify-center p-8"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" /></div>;
  }

  return (
    <>
      <div className="overflow-hidden rounded-lg bg-white shadow">
        <div className="border-b border-gray-200 bg-gray-50 px-6 py-3">
          <p className="text-sm text-gray-700">
            Showing <span className="font-medium">{total === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to{' '}
            <span className="font-medium">{Math.min(currentPage * ITEMS_PER_PAGE, total)}</span> of <span className="font-medium">{total}</span> clubs
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {['Club Name', 'Email', 'Status', 'Sponsor Budget', 'Allocated Budget', 'Allocated Spent', 'Locked (Sponsor)', 'Locked (Allocated)', 'Allocated Remaining', 'Total Available'].map((header) => (
                  <th key={header} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{header}</th>
                ))}
                {canEdit && <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {clubs.map((club) => {
                const isEditing = editingClub?.id === club.id;
                const values = preview(club);
                return (
                  <tr key={club.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">{club.name}</td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">{club.email}</td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${club.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {club.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 align-top">
                      {isEditing && isOfficeClerkEditor ? (
                        <input type="number" step="0.01" min="0" value={form.sponsorBudget} onChange={(event) => setField('sponsorBudget', event.target.value)} className="w-32 rounded border border-blue-300 px-2 py-1 text-sm text-black focus:border-transparent focus:ring-2 focus:ring-blue-500" />
                      ) : (
                        <>
                          <div className="text-sm text-gray-900">{money(values.sponsorBudget)}</div>
                          <div className="text-xs text-gray-500">{isDeanEditor ? 'Read-only' : 'Editable by clerk'}</div>
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 align-top">
                      {isEditing && isDeanEditor ? (
                        <input type="number" step="0.01" min="0" value={form.allocatedBudget} onChange={(event) => setField('allocatedBudget', event.target.value)} className="w-32 rounded border border-blue-300 px-2 py-1 text-sm text-black focus:border-transparent focus:ring-2 focus:ring-blue-500" />
                      ) : (
                        <>
                          <div className="text-sm text-gray-900">{money(values.allocatedBudget)}</div>
                          {isOfficeClerkEditor && (
                            <div className="text-xs text-gray-500">Read-only for clerk</div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 align-top">
                      {isEditing && isOfficeClerkEditor ? (
                        <input type="number" step="0.01" min="0" value={form.allocatedSpent} onChange={(event) => setField('allocatedSpent', event.target.value)} className="w-32 rounded border border-blue-300 px-2 py-1 text-sm text-black focus:border-transparent focus:ring-2 focus:ring-blue-500" />
                      ) : (
                        <>
                          <div className="text-sm text-gray-900">{money(values.allocatedSpent)}</div>
                          <div className="text-xs text-gray-500">{isDeanEditor ? 'Resets on save' : 'Editable by clerk'}</div>
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-amber-700">{money(Number(club.lockedSponsor))}</td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-amber-700">{money(Number(club.lockedAllocated))}</td>
                    <td className={`whitespace-nowrap px-6 py-4 text-sm font-medium ${values.allocatedRemaining >= 0 ? 'text-blue-600' : 'text-red-600'}`}>{money(values.allocatedRemaining)}</td>
                    <td className="whitespace-nowrap px-6 py-4 align-top">
                      <div className={`text-sm font-bold ${values.totalAvailable >= 0 ? 'text-green-600' : 'text-red-600'}`}>{money(values.totalAvailable)}</div>
                    </td>
                    {canEdit && (
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                        {isEditing ? (
                          <div className="flex gap-2">
                            <button onClick={handleSaveClick} disabled={updateBudgetMutation.isPending} className="rounded bg-green-600 px-3 py-1 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50">Save</button>
                            <button onClick={stopEditing} disabled={updateBudgetMutation.isPending} className="rounded bg-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-400 disabled:opacity-50">Cancel</button>
                          </div>
                        ) : (
                          <button onClick={() => startEditing(club)} className="font-medium text-blue-600 hover:text-blue-900">Edit Budget</button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {clubs.length === 0 && <div className="py-8 text-center text-gray-500">No clubs found</div>}
        {totalPages > 1 && (
          <div className="border-t border-gray-200 bg-gray-50 px-6 py-4">
            <div className="flex items-center justify-between">
              <button onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))} disabled={currentPage === 1} className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
              <div className="flex gap-2">
                {pageNumbers(currentPage, totalPages).map((page, index) => typeof page === 'number' ? (
                  <button key={index} onClick={() => setCurrentPage(page)} className={`relative inline-flex items-center rounded-md border px-4 py-2 text-sm font-medium ${currentPage === page ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}>{page}</button>
                ) : (
                  <span key={index} className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700">{page}</span>
                ))}
              </div>
              <button onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages} className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
            </div>
          </div>
        )}
      </div>

      {showConfirmDialog && confirmData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="mx-4 w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-semibold text-gray-900">Confirm Budget Update</h3>
            <div className="mb-6 space-y-3">
              <div className="rounded border border-blue-200 bg-blue-50 p-3 text-sm text-gray-700">
                <p><span className="font-medium">Club:</span> {confirmData.clubName}</p>
                <p className="mt-1"><span className="font-medium">Sponsor Budget:</span> {money(confirmData.sponsorBudget)}</p>
                <p className="mt-1"><span className="font-medium">Allocated Budget:</span> {money(confirmData.allocatedBudget)}</p>
                <p className="mt-1"><span className="font-medium">Allocated Spent:</span> {money(confirmData.allocatedSpent)}</p>
              </div>
              {isDeanEditor ? (
                <div className="rounded border border-yellow-300 bg-yellow-50 p-3">
                  <p className="mb-1 text-sm font-semibold text-yellow-800">⚠️ Important Notice</p>
                  <p className="text-sm text-yellow-700">The <strong>Allocated Spent</strong> will be reset to ₹0 for the new academic year.</p>
                  <p className="mt-2 text-sm text-yellow-700">Sponsor budget will remain unchanged in the club account.</p>
                  {confirmData.willResetSpent && <p className="mt-2 text-sm font-medium text-yellow-800">Existing spent value will be cleared on save.</p>}
                </div>
              ) : (
                <div className="space-y-3 rounded border border-orange-300 bg-orange-50 p-3 text-sm text-orange-700">
                  <p>
                    This edit will update the live sponsor and allocated spent values without any automatic reset.
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-orange-800">
                      Remark
                    </label>
                    <textarea
                      value={form.remark}
                      onChange={(event) => setField('remark', event.target.value)}
                      rows={3}
                      className="w-full rounded border border-orange-300 px-3 py-2 text-sm text-black focus:border-transparent focus:ring-2 focus:ring-orange-500"
                      placeholder="Reason for this budget edit"
                    />
                    {!form.remark.trim() && (
                      <p className="mt-1 text-xs text-red-600">
                        Remark is required for office clerk edits.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  if (!confirmData) return;
                  if (isOfficeClerkEditor && !form.remark.trim()) {
                    return;
                  }
                  updateBudgetMutation.mutate({
                    ...confirmData,
                    remark: isOfficeClerkEditor ? form.remark.trim() : '',
                  });
                }}
                disabled={updateBudgetMutation.isPending || (isOfficeClerkEditor && !form.remark.trim())}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {updateBudgetMutation.isPending ? 'Updating...' : 'Confirm'}
              </button>
              <button onClick={() => { setShowConfirmDialog(false); setConfirmData(null); }} disabled={updateBudgetMutation.isPending} className="flex-1 rounded-lg bg-gray-200 px-4 py-2 font-medium text-gray-700 hover:bg-gray-300 disabled:opacity-50">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
