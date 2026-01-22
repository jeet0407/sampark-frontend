'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function Home() {
  const [status, setStatus] = useState<string>('loading...');

  useEffect(() => {
    apiFetch<{ status: string }>('/health')
      .then((data) => {
        setStatus(data.status);
      })
      .catch(() => {
        setStatus('backend not reachable');
      });
  }, []);

  return <h1>Backend status: {status}</h1>;
}
