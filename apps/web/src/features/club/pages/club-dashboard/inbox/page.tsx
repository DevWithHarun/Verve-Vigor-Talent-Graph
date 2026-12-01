'use client';

import { useEffect } from 'react';
import { useRouter } from '@/shared/utils/navigation';

export default function ClubInboxRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/messages'); }, [router]);
  return null;
}
