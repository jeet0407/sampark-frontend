import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: true,  // Enable refetch on focus to detect auth changes
      staleTime: 0,
      gcTime: 1000 * 60 * 10,    // 10 minutes
    },
  },
});