'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getMe, logout as logoutApi, type MeResponse, type UserRole } from '@/lib/auth';
import { ApiError } from '@/lib/api';

type UseAuthOptions = {
  required?: boolean;
  allowedRoles?: UserRole[];
  redirectTo?: string;
  onUnauthorized?: () => void;
};

export function useAuth(options: UseAuthOptions = {}) {
  const {
    required = true,
    allowedRoles,
    redirectTo = '/login',
  } = options;

  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: ({ signal }) => getMe(signal),
    retry: false,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
  });

  const user = query.data as MeResponse | undefined;
  const isLoading = query.isLoading;
  const error = query.error as ApiError | null;

  // Check authentication status
  const isAuthenticated = !!user;
  const isUnauthorized = error?.status === 401;

  // Check role access
  const hasAccess = !allowedRoles || (user && allowedRoles.includes(user.role));

  // Auto-redirect on auth failure
  useEffect(() => {
    if (!isLoading && required) {
      // Redirect if unauthorized or no user
      if (isUnauthorized || (!user && !isLoading)) {
        queryClient.clear();
        if (pathname !== redirectTo) {
          router.replace(redirectTo);
        }
        return;
      }

      // Redirect if user doesn't have required role
      if (user && !hasAccess) {
        if (pathname !== redirectTo) {
          router.replace(redirectTo);
        }
      }
    }
  }, [isLoading, isUnauthorized, user, hasAccess, required, router, redirectTo, queryClient, pathname]);

  // Get redirect path based on role
  const getDashboardPath = (role: UserRole): string => {
    switch (role) {
      case 'SUPER_ADMIN':
        return '/dashboard/admin';
      case 'FACULTY':
        return '/dashboard/faculty';
      case 'STUDENT_HEAD':
        return '/dashboard/student';
      case 'OFFICE_CLERK':
        return '/dashboard/office/office-clerk';
      case 'CHAIRMAN_F_SW':
        return '/dashboard/office/chairman';
      case 'ASSOCIATE_DEAN_SW':
        return '/dashboard/office/associate-dean';
      case 'DEAN_SW':
        return '/dashboard/office/dean';
      default:
        return '/login';
    }
  };

  const logout = async () => {
    try {
      await logoutApi();
    } catch {
      // Ignore logout errors
    } finally {
      queryClient.clear();
      if (pathname !== '/login') {
        router.replace('/login');
      }
    }
  };

  return {
    user,
    isLoading,
    isAuthenticated,
    isUnauthorized,
    hasAccess,
    error,
    logout,
    refetch: query.refetch,
    getDashboardPath,
    required,
    redirectTo,
    allowedRoles,
  };
}
