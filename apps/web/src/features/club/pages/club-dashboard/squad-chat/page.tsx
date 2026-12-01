'use client';

import { useEffect } from 'react';
import { useRouter } from '@/shared/utils/navigation';
import { Loader2 } from 'lucide-react';

export default function SquadChatRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/messages');
  }, [router]);
  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="animate-spin" />
    </div>
  );
}
