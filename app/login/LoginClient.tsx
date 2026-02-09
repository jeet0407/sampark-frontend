'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { getMe, type MeResponse } from '@/lib/auth';
import { useAuth } from '@/hooks/useAuth';
import Link from 'next/link';

type LoginType = 'FACULTY' | 'STUDENT_HEAD' | 'OFFICE';

export default function LoginClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading, getDashboardPath } = useAuth({ required: false });

  const [loginType, setLoginType] = useState<LoginType | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && user) {
      router.push(getDashboardPath(user.role));
    }
  }, [authLoading, user, router, getDashboardPath]);

  const loginMutation = useMutation({
    mutationFn: async (data: { email: string; password: string; loginType: LoginType }) => {
      // Step 1: Login
      await apiFetch<{ message: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      // Step 2: Get user info
      const user = await getMe();
      return user;
    },
    onSuccess: (user: MeResponse) => {
      // Update auth cache
      queryClient.setQueryData(['auth', 'me'], user);

      // Redirect based on role
      router.push(getDashboardPath(user.role));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginType || !email || !password) return;
    loginMutation.mutate({ email, password, loginType });
  };

  const resetForm = () => {
    setLoginType(null);
    setEmail('');
    setPassword('');
    loginMutation.reset();
  };

  // Show loading if checking auth status
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-blue-50 to-indigo-100">
        <svg className="animate-spin h-10 w-10 text-blue-600" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }

  // Don't show login if already authenticated
  if (user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4 text-black">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8 space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome</h1>
            <p className="text-gray-600">Sign in to continue to Sampark</p>
          </div>

          {!loginType && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600 text-center font-medium">Select your role</p>
              <div className="grid grid-cols-1 gap-4">
                <button
                  onClick={() => setLoginType('STUDENT_HEAD')}
                  className="px-6 py-4 bg-linear-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-xl hover:from-blue-600 hover:to-blue-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                >
                  Student Head
                </button>
                <button
                  onClick={() => setLoginType('FACULTY')}
                  className="px-6 py-4 bg-linear-to-r from-indigo-500 to-indigo-600 text-white font-semibold rounded-xl hover:from-indigo-600 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                >
                  Faculty
                </button>
                <button
                  onClick={() => setLoginType('OFFICE')}
                  className="px-6 py-4 bg-linear-to-r from-purple-500 to-purple-600 text-white font-semibold rounded-xl hover:from-purple-600 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                >
                  Office Staff
                </button>
              </div>
            </div>
          )}

          {loginType && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-medium text-gray-700">
                  Login as{' '}
                  {loginType === 'STUDENT_HEAD'
                    ? 'Student Head'
                    : loginType === 'FACULTY'
                    ? 'Faculty'
                    : 'Office Staff'}
                </p>
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={loginMutation.isPending}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
                >
                  Change
                </button>
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="club/faculty@svnit.ac.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loginMutation.isPending}
                  autoComplete="email"
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all duration-200 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loginMutation.isPending}
                  autoComplete="current-password"
                  required
                  minLength={6}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all duration-200 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <button
                type="submit"
                disabled={loginMutation.isPending || !email || !password}
                className="w-full py-3 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none transform hover:-translate-y-0.5"
              >
                {loginMutation.isPending ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Signing in…
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>

              {loginMutation.isError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-600 font-medium flex items-center gap-2">
                    <span>❌</span>
                    {(loginMutation.error as Error).message || 'Login failed. Please try again.'}
                  </p>
                </div>
              )}

                <div className="text-center pt-2">
                  <Link 
                    href="/forgot-password" 
                    className="text-sm text-gray-500 hover:text-blue-600 transition-colors"
                  >
                    Forgot your password?
                  </Link>
                </div>

            </form>
          )}
        </div>
      </div>
    </div>
  );
}