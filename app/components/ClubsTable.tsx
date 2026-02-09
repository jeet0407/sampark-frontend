'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Club = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  sponsorBudget: string;
  allocatedBudget: string;
  totalSpent: string;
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
  const [editingClub, setEditingClub] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [budgetForm, setBudgetForm] = useState({
    sponsorBudget: '',
    allocatedBudget: '',
    totalSpent: '',
  });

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
      budgets 
    }: { 
      clubId: string; 
      budgets: { 
        sponsorBudget: number; 
        allocatedBudget: number; 
        totalSpent: number 
      } 
    }) => {
      return apiFetch(`/office/clubs/${clubId}/budget`, {
        method: 'PATCH',
        body: JSON.stringify(budgets),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['office', 'clubs'] });
      setEditingClub(null);
    },
  });

  const handleEdit = (club: Club) => {
    setEditingClub(club.id);
    setBudgetForm({
      sponsorBudget: club.sponsorBudget,
      allocatedBudget: club.allocatedBudget,
      totalSpent: club.totalSpent,
    });
  };

  const handleSave = (clubId: string) => {
    updateBudgetMutation.mutate({
      clubId,
      budgets: {
        sponsorBudget: parseFloat(budgetForm.sponsorBudget),
        allocatedBudget: parseFloat(budgetForm.allocatedBudget),
        totalSpent: parseFloat(budgetForm.totalSpent),
      },
    });
  };

  const handleCancel = () => {
    setEditingClub(null);
    setBudgetForm({
      sponsorBudget: '',
      allocatedBudget: '',
      totalSpent: '',
    });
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

  // Generate page numbers to display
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
    <div className="bg-white rounded-lg shadow overflow-hidden">
      {/* Pagination Info */}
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
                Total Spent
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Documents
              </th>
              {canEdit && (
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {clubs.map((club) => (
              <tr key={club.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{club.name}</div>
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
                  {editingClub === club.id ? (
                    <input
                      type="number"
                      step="0.01"
                      value={budgetForm.sponsorBudget}
                      onChange={(e) =>
                        setBudgetForm({ ...budgetForm, sponsorBudget: e.target.value })
                      }
                      className="w-24 px-2 py-1 border rounded text-sm text-black"
                    />
                  ) : (
                    <div className="text-sm text-gray-900">₹{club.sponsorBudget}</div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {editingClub === club.id ? (
                    <input
                      type="number"
                      step="0.01"
                      value={budgetForm.allocatedBudget}
                      onChange={(e) =>
                        setBudgetForm({ ...budgetForm, allocatedBudget: e.target.value })
                      }
                      className="w-24 px-2 py-1 border rounded text-sm text-black"
                    />
                  ) : (
                    <div className="text-sm text-gray-900">₹{club.allocatedBudget}</div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {editingClub === club.id ? (
                    <input
                      type="number"
                      step="0.01"
                      value={budgetForm.totalSpent}
                      onChange={(e) =>
                        setBudgetForm({ ...budgetForm, totalSpent: e.target.value })
                      }
                      className="w-24 px-2 py-1 border rounded text-sm text-black"
                    />
                  ) : (
                    <div className="text-sm text-gray-900">₹{club.totalSpent}</div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900">{club._count?.documents || 0}</div>
                </td>
                {canEdit && (
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    {editingClub === club.id ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSave(club.id)}
                          disabled={updateBudgetMutation.isPending}
                          className="text-green-600 hover:text-green-900 disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          onClick={handleCancel}
                          disabled={updateBudgetMutation.isPending}
                          className="text-gray-600 hover:text-gray-900 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleEdit(club)}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        Edit Budget
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {clubs.length === 0 && (
        <div className="text-center py-8 text-gray-500">No clubs found</div>
      )}

      {/* Pagination Controls */}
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
  );
}
