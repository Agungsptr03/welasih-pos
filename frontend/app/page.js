'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getUser } from '@/lib/api';
import { DEFAULT_ROUTE } from '@/lib/rbac';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const u = getUser();
    router.replace(u ? (DEFAULT_ROUTE[u.role] || '/kasir') : '/login');
  }, [router]);
  return null;
}
