export const API_BASE_URL = 'http://localhost:4000'; // change in prod

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include', // 🔑 cookie support
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    // NestJS can return message as string or array
    const message = Array.isArray(error.message) 
      ? error.message[0] 
      : error.message || error.error || 'Request failed';
    throw new Error(message);
  }

  return res.json();
}
