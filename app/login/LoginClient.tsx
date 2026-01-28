'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type LoginType = 'FACULTY' | 'STUDENT_HEAD';
type UserRole = 'SUPER_ADMIN' | 'FACULTY' | 'STUDENT_HEAD';

export default function LoginClient() {
  const [loginType, setLoginType] = useState<LoginType | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const loginMutation = useMutation({
    mutationFn: () =>
      apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          loginType,
        }),
      }),
    onSuccess: async () => {
        try {
            const me = await apiFetch<{ role: UserRole; id: string }>('/auth/me');

            if (me.role === 'SUPER_ADMIN') {
              window.location.href = '/dashboard/admin';
            } else if (me.role === 'FACULTY') {
              window.location.href = '/dashboard/faculty';
            } else if (me.role === 'STUDENT_HEAD') {
              window.location.href = '/dashboard/student';
            } else {
              window.location.href = '/login';
            }
        } catch (error) {
            console.error('Failed to fetch user info:', error);
            window.location.href = '/login';
        }
    },
  });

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
              <div className="grid grid-cols-2 gap-4">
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
              </div>
            </div>
          )}

          {loginType && (
            <div className="space-y-5">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-medium text-gray-700">
                  Login as {loginType === 'STUDENT_HEAD' ? 'Student Head' : 'Faculty'}
                </p>
                <button
                  onClick={() => {
                    setLoginType(null);
                    setEmail('');
                    setPassword('');
                  }}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  Change
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="club/faculty@svnit.ac.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all duration-200"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all duration-200"
                />
              </div>

              <button
                disabled={loginMutation.isPending || !email || !password}
                onClick={() => loginMutation.mutate()}
                className="w-full py-3 bg-linear-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:from-blue-600 disabled:hover:to-indigo-600 disabled:transform-none transform hover:-translate-y-0.5"
              >
                {loginMutation.isPending ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Logging in…
                  </span>
                ) : 'Sign In'}
              </button>

              {loginMutation.isError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-600 font-medium">
                    {(loginMutation.error as Error).message}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
