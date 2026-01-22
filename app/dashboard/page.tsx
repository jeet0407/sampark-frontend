'use client';

import { useEffect } from 'react';
import { getMe } from '@/lib/auth';

export default function DashboardRouter() {
  useEffect(() => {
    getMe()
      .then((user) => {
        if (user.role === 'SUPER_ADMIN') {
          window.location.href = '/dashboard/admin';
        } else if (user.role === 'FACULTY') {
          window.location.href = '/dashboard/faculty';
        } else {
          window.location.href = '/dashboard/student';
        }
      })
      .catch(() => {
        window.location.href = '/login';
      });
  }, []);

  return <p className="p-6">Redirecting…</p>;
}
