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
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <svg className="animate-spin h-10 w-10 text-black" viewBox="0 0 24 24">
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
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4 text-black">
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-extrabold tracking-tight text-black">SAMPARK</h1>
          <p className="mt-1 text-sm text-neutral-500 tracking-wide uppercase">Document Management Portal</p>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm p-8 space-y-6">

          {!loginType && (
            <div className="space-y-5">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-black">Sign In</h2>
                <p className="text-sm text-neutral-500 mt-1">Choose your role to continue</p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => setLoginType('STUDENT_HEAD')}
                  className="group flex items-center gap-4 px-5 py-4 bg-white border border-neutral-200 rounded-xl hover:border-black hover:bg-neutral-50 transition-all duration-200"
                >
                  <span className="flex items-center justify-center w-10 h-10 rounded-full bg-black text-white text-sm font-bold shrink-0">S</span>
                  <div className="text-left">
                    <span className="block font-semibold text-black group-hover:text-black">Student Head</span>
                    <span className="block text-xs text-neutral-400">Club & student organization leads</span>
                  </div>
                  <svg className="ml-auto w-5 h-5 text-neutral-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
                </button>
                <button
                  onClick={() => setLoginType('FACULTY')}
                  className="group flex items-center gap-4 px-5 py-4 bg-white border border-neutral-200 rounded-xl hover:border-black hover:bg-neutral-50 transition-all duration-200"
                >
                  <span className="flex items-center justify-center w-10 h-10 rounded-full bg-black text-white text-sm font-bold shrink-0">F</span>
                  <div className="text-left">
                    <span className="block font-semibold text-black group-hover:text-black">Faculty</span>
                    <span className="block text-xs text-neutral-400">Faculty advisors & coordinators</span>
                  </div>
                  <svg className="ml-auto w-5 h-5 text-neutral-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
                </button>
                <button
                  onClick={() => setLoginType('OFFICE')}
                  className="group flex items-center gap-4 px-5 py-4 bg-white border border-neutral-200 rounded-xl hover:border-black hover:bg-neutral-50 transition-all duration-200"
                >
                  <span className="flex items-center justify-center w-10 h-10 rounded-full bg-black text-white text-sm font-bold shrink-0">O</span>
                  <div className="text-left">
                    <span className="block font-semibold text-black group-hover:text-black">Office Staff</span>
                    <span className="block text-xs text-neutral-400">Clerks, deans & administration</span>
                  </div>
                  <svg className="ml-auto w-5 h-5 text-neutral-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
                </button>
              </div>
            </div>
          )}

          {loginType && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-black text-white text-xs font-bold">
                    {loginType === 'STUDENT_HEAD' ? 'S' : loginType === 'FACULTY' ? 'F' : 'O'}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-black">
                      {loginType === 'STUDENT_HEAD'
                        ? 'Student Head'
                        : loginType === 'FACULTY'
                        ? 'Faculty'
                        : 'Office Staff'}
                    </p>
                    <p className="text-xs text-neutral-400">Enter your credentials</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={loginMutation.isPending}
                  className="text-xs text-neutral-500 hover:text-black font-medium disabled:opacity-50 transition-colors underline underline-offset-2"
                >
                  Change role
                </button>
              </div>

              <div className="h-px bg-neutral-100" />

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-neutral-700 mb-1.5">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="you@svnit.ac.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loginMutation.isPending}
                  autoComplete="email"
                  required
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-lg focus:ring-2 focus:ring-black/10 focus:border-black outline-none transition-all duration-200 disabled:bg-neutral-100 disabled:cursor-not-allowed text-sm placeholder:text-neutral-400"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-neutral-700 mb-1.5">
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
                  className="w-full px-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-lg focus:ring-2 focus:ring-black/10 focus:border-black outline-none transition-all duration-200 disabled:bg-neutral-100 disabled:cursor-not-allowed text-sm placeholder:text-neutral-400"
                />
              </div>

              <button
                type="submit"
                disabled={loginMutation.isPending || !email || !password}
                className="w-full py-2.5 bg-black text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loginMutation.isPending ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" viewBox="0 0 24 24">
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
                <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                  <p className="text-sm text-red-600 font-medium flex items-center gap-2">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    {(loginMutation.error as Error).message || 'Login failed. Please try again.'}
                  </p>
                </div>
              )}

              <div className="text-center pt-1">
                <Link
                  href="/forgot-password"
                  className="text-xs text-neutral-400 hover:text-black transition-colors underline underline-offset-2"
                >
                  Forgot your password?
                </Link>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-neutral-400 mt-6">&copy; {new Date().getFullYear()} SVNIT &middot; Sampark</p>
      </div>
    </div>
  );
}