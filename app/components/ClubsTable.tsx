'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  createdAt: string;
  loginUser?: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  };
  _count?: {
    documents: number;
  };
};

type ClubsResponse = {
  clubs: Club[];
  total: number;
  limit: number;
  offset: number;
};

type ClubsTableProps = {
  canEdit?: boolean;
};

export default function ClubsTable({ canEdit = false }: ClubsTableProps) {
  const queryClient = useQueryClient();
  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [allocatedBudget, setAllocatedBudget] = useState('');
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmData, setConfirmData] = useState<{
    clubId: string;
    clubName: string;
    oldBudget: number;
    newBudget: number;
    willResetSpent: boolean;
  } | null>(null);

  const itemsPerPage = 10;

  const { data, isLoading } = useQuery({
    queryKey: ['office', 'clubs', currentPage],
    queryFn: () => {
      const offset = (currentPage - 1) * itemsPerPage;
      return apiFetch<ClubsResponse>(
        `/office/clubs?limit=${itemsPerPage}&offset=${offset}`,
      );
    },
  });

  const updateBudgetMutation = useMutation({
    mutationFn: async ({
      clubId,
      allocatedBudget,
    }: {
      clubId: string;
      allocatedBudget: number;
    }) => {
      return apiFetch<{ message: string }>(`/office/clubs/${clubId}/budget`, {
        method: 'PATCH',
        body: JSON.stringify({ allocatedBudget }),
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['office', 'clubs'] });
      setEditingClub(null);
      setAllocatedBudget('');
      setShowConfirmDialog(false);
      setConfirmData(null);

      alert(data.message || 'Budget updated successfully!');
    },
    onError: (error: Error) => {
      alert(`Error: ${error.message}`);
    },
  });

  const handleEdit = (club: Club) => {
    setEditingClub(club);
    setAllocatedBudget(club.allocatedBudget.toString());
  };

  const handleSaveClick = () => {
    if (!editingClub) return;

    const newBudget = Number(allocatedBudget);

    if (isNaN(newBudget)) {
      alert('Please enter a valid number for allocated budget');
      return;
    }

    if (newBudget < 0) {
      alert('Allocated budget cannot be negative');
      return;
    }

    const oldBudget = Number(editingClub.allocatedBudget);
    const willResetSpent = oldBudget !== newBudget && Number(editingClub.allocatedSpent) > 0;

    setConfirmData({
      clubId: editingClub.id,
      clubName: editingClub.name,
      oldBudget,
      newBudget,
      willResetSpent,
    });
    setShowConfirmDialog(true);
  };

  const handleConfirmSave = () => {
    if (!confirmData) return;

    updateBudgetMutation.mutate({
      clubId: confirmData.clubId,
      allocatedBudget: confirmData.newBudget,
    });
  };

  const handleCancel = () => {
    setEditingClub(null);
    setAllocatedBudget('');
  };

  const handleCancelConfirm = () => {
    setShowConfirmDialog(false);
    setConfirmData(null);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const clubs = data?.clubs || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / itemsPerPage);

  const handlePreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  const handlePageClick = (page: number) => {
    setCurrentPage(page);
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  };

  return (
    <>
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-3 border-b border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-700">
            Showing{' '}
            <span className="font-medium">
              {total === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}
            </span>{' '}
            to{' '}
            <span className="font-medium">
              {Math.min(currentPage * itemsPerPage, total)}
            </span>{' '}
            of <span className="font-medium">{total}</span> clubs
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Club Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Sponsor Budget
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Allocated Budget
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Allocated Spent
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Locked (Sponsor)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Locked (Allocated)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Allocated Remaining
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total Available
                </th>
                
                {canEdit && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {clubs.map((club) => {
                const allocatedRemaining =
                  Number(club.allocatedBudget) - Number(club.allocatedSpent) - Number(club.lockedAllocated);
                const totalAvailable =
                  Number(club.sponsorBudget) - Number(club.lockedSponsor) + allocatedRemaining;

                return (
                  <tr key={club.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {club.name}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-500">{club.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          club.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {club.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        Rs {Number(club.sponsorBudget).toLocaleString('en-IN')}
                      </div>
                      <div className="text-xs text-gray-500">Read-only</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingClub?.id === club.id ? (
                        <div>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={allocatedBudget}
                            onChange={(e) => setAllocatedBudget(e.target.value)}
                            className="w-32 px-2 py-1 border border-blue-300 rounded text-sm text-black focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="Enter amount"
                          />
                          {Number(allocatedBudget) < 0 && (
                            <p className="text-xs text-red-600 mt-1">
                              Cannot be negative
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="text-sm text-gray-900">
                          Rs {Number(club.allocatedBudget).toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        Rs {Number(club.allocatedSpent).toLocaleString('en-IN')}
                      </div>
                      <div className="text-xs text-gray-500">Auto-updated</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className={`text-sm font-medium ${Number(club.lockedSponsor) > 0 ? 'text-amber-700' : 'text-gray-400'}`}>
                        Rs {Number(club.lockedSponsor).toLocaleString('en-IN')}
                      </div>
                      {Number(club.lockedSponsor) > 0 && (
                        <div className="text-xs text-amber-500">Reserved</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className={`text-sm font-medium ${Number(club.lockedAllocated) > 0 ? 'text-amber-700' : 'text-gray-400'}`}>
                        Rs {Number(club.lockedAllocated).toLocaleString('en-IN')}
                      </div>
                      {Number(club.lockedAllocated) > 0 && (
                        <div className="text-xs text-amber-500">Reserved</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div
                        className={`text-sm font-medium ${
                          allocatedRemaining >= 0
                            ? 'text-blue-600'
                            : 'text-red-600'
                        }`}
                      >
                        Rs {allocatedRemaining.toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div
                        className={`text-sm font-bold ${
                          totalAvailable >= 0
                            ? 'text-green-600'
                            : 'text-red-600'
                        }`}
                      >
                        Rs {totalAvailable.toLocaleString('en-IN')}
                      </div>
                    </td>
                    
                    {canEdit && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {editingClub?.id === club.id ? (
                          <div className="flex gap-2">
                            <button
                              onClick={handleSaveClick}
                              disabled={
                                updateBudgetMutation.isPending ||
                                Number(allocatedBudget) < 0
                              }
                              className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Save
                            </button>
                            <button
                              onClick={handleCancel}
                              disabled={updateBudgetMutation.isPending}
                              className="px-3 py-1 bg-gray-300 text-gray-700 rounded hover:bg-gray-400 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleEdit(club)}
                            className="text-blue-600 hover:text-blue-900 font-medium"
                          >
                            Edit Budget
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {clubs.length === 0 && (
          <div className="text-center py-8 text-gray-500">No clubs found</div>
        )}

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <button
                onClick={handlePreviousPage}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>

              <div className="flex gap-2">
                {getPageNumbers().map((page, index) =>
                  typeof page === 'number' ? (
                    <button
                      key={index}
                      onClick={() => handlePageClick(page)}
                      className={`relative inline-flex items-center px-4 py-2 text-sm font-medium border rounded-md ${
                        currentPage === page
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'text-gray-700 bg-white border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ) : (
                    <span
                      key={index}
                      className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700"
                    >
                      {page}
                    </span>
                  ),
                )}
              </div>

              <button
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && confirmData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Confirm Budget Update
            </h3>

            <div className="space-y-3 mb-6">
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <p className="text-sm text-gray-700">
                  <span className="font-medium">Club:</span> {confirmData.clubName}
                </p>
                <p className="text-sm text-gray-700 mt-1">
                  <span className="font-medium">Current Allocated Budget:</span>{' '}
                  Rs {confirmData.oldBudget.toLocaleString('en-IN')}
                </p>
                <p className="text-sm text-gray-700 mt-1">
                  <span className="font-medium">New Allocated Budget:</span>{' '}
                  Rs {confirmData.newBudget.toLocaleString('en-IN')}
                </p>
              </div>

              <div className="bg-yellow-50 border border-yellow-300 rounded p-3">
                <p className="text-sm font-semibold text-yellow-800 mb-1">
                  ⚠️ Important Notice
                </p>
                <p className="text-sm text-yellow-700">
                  The <strong>Allocated Spent</strong> will be reset to ₹0 for the new academic year.
                </p>
                <p className="text-sm text-yellow-700 mt-2">
                  Sponsor budget will remain unchanged in the club account.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleConfirmSave}
                disabled={updateBudgetMutation.isPending}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {updateBudgetMutation.isPending ? 'Updating...' : 'Confirm'}
              </button>
              <button
                onClick={handleCancelConfirm}
                disabled={updateBudgetMutation.isPending}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:opacity-50 font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}