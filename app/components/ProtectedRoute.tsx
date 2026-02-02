'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { type UserRole } from '@/lib/auth';

type ProtectedRouteProps = {
  children: React.ReactNode;
  allowedRoles: UserRole[];
  redirectTo?: string;
  loadingComponent?: React.ReactNode;
};

export default function ProtectedRoute({
  children,
  allowedRoles,
  redirectTo = '/login',
  loadingComponent,
}: ProtectedRouteProps) {
  const router = useRouter();
  const { user, isLoading, isUnauthorized, getDashboardPath } = useAuth({
    required: true,
    allowedRoles,
    redirectTo,
  });

  const hasAccess = user && allowedRoles.includes(user.role);

  useEffect(() => {
    if (!isLoading) {
      if (isUnauthorized) {
        router.push(redirectTo);
      } else if (user && !hasAccess) {
        // Redirect to their correct dashboard
        router.push(getDashboardPath(user.role));
      }
    }
  }, [isLoading, isUnauthorized, user, hasAccess, router, redirectTo, getDashboardPath]);

  if (isLoading) {
    return (
      loadingComponent || (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <svg
              className="animate-spin h-10 w-10 text-blue-600 mx-auto mb-4"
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
            <p className="text-gray-600">Loading…</p>
          </div>
        </div>
      )
    );
  }

  if (!user || !hasAccess) {
    return null;
  }

  return <>{children}</>;
}