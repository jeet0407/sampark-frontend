'use client';

import { useEffect, useState } from 'react';
import { getMe } from '@/lib/auth';

export default function ProtectedAdmin({
  children,
}: {
  children: React.ReactNode;
}) {
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    getMe()
      .then((user) => {
        if (user.role === 'SUPER_ADMIN') {
          setAllowed(true);
        } else {
          window.location.href = '/dashboard';
        }
      })
      .catch((error) => {
        console.error('Failed to verify admin access:', error);
        window.location.href = '/login';
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="p-6">Checking admin access…</p>;
  }

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
}
