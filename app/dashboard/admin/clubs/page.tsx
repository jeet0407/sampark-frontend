'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Club = {
  id: string;
  name: string;
  email: string;
};

export default function ClubsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});

  const clubsQuery = useQuery({
    queryKey: ['admin-clubs'],
    queryFn: () => apiFetch<Club[]>('/admin/clubs'),
  });

  const createClub = useMutation({
    mutationFn: () =>
      apiFetch('/admin/clubs', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      }),
    onSuccess: () => {
      setName('');
      setEmail('');
      setPassword('');
      setErrors({});
      qc.invalidateQueries({ queryKey: ['admin-clubs'] });
    },
  });

  const validateForm = () => {
    const newErrors: typeof errors = {};
    
    if (!name || name.length < 2) {
      newErrors.name = 'Club name must be at least 2 characters';
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    
    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreateClub = () => {
    if (!validateForm()) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to create this club?\n\nClub Name: ${name}\nEmail: ${email}\n\nThis will also create a Student Head login account with this email.`
    );

    if (confirmed) {
      createClub.mutate();
    }
  };

  return (
    <div className="text-black">
      <h1 className="text-xl font-semibold mb-4">Clubs</h1>
      <p className="text-sm text-gray-600 mb-6">
        Creating a club will automatically create a Student Head login account with the same email.
      </p>

      <div className="space-y-3 mb-6 max-w-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors({ ...errors, name: undefined });
              }}
              placeholder="Club name"
              className={`border px-3 py-2 rounded w-full ${
                errors.name ? 'border-red-500' : ''
              }`}
            />
            {errors.name && (
              <p className="text-red-500 text-xs mt-1">{errors.name}</p>
            )}
          </div>
          <div>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors({ ...errors, email: undefined });
              }}
              placeholder="Club email (used for login)"
              className={`border px-3 py-2 rounded w-full ${
                errors.email ? 'border-red-500' : ''
              }`}
            />
            {errors.email && (
              <p className="text-red-500 text-xs mt-1">{errors.email}</p>
            )}
          </div>
        </div>
        <div>
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors({ ...errors, password: undefined });
            }}
            placeholder="Password for Student Head login (min 8 characters)"
            className={`border px-3 py-2 rounded w-full ${
              errors.password ? 'border-red-500' : ''
            }`}
          />
          {errors.password && (
            <p className="text-red-500 text-xs mt-1">{errors.password}</p>
          )}
        </div>
        <button
          onClick={handleCreateClub}
          disabled={createClub.isPending}
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50 hover:bg-blue-700 transition-colors"
        >
          {createClub.isPending ? 'Creating Club & Student Head…' : 'Create Club'}
        </button>
      </div>

      {createClub.isError && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600 font-medium">
            {(createClub.error as Error).message || 'Failed to create club'}
          </p>
        </div>
      )}

      {clubsQuery.isLoading && <p>Loading…</p>}

      {clubsQuery.isError && (
        <p className="text-red-600">Failed to load clubs.</p>
      )}

      {clubsQuery.data && clubsQuery.data.length === 0 && (
        <p className="text-gray-500">No clubs created yet.</p>
      )}

      {clubsQuery.data && clubsQuery.data.length > 0 && (
        <ul className="space-y-2">
          {clubsQuery.data.map((club) => (
            <li
              key={club.id}
              className="p-4 bg-white border rounded shadow-sm"
            >
              <div className="font-semibold text-gray-900">{club.name}</div>
              <div className="text-sm text-gray-600">{club.email}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
