'use client';

import { useEffect, useState } from 'react';
import { useAuth, useUser } from '@/integrations/firebase';

export function useMessagingUnread() {
  const { user } = useUser();
  const auth = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    let active = true;
    const refresh = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const response = await fetch('/api/messaging/conversations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error('Could not load message unread count.');
        const result = await response.json() as { items: Array<{ unread?: boolean }> };
        if (active) setUnreadCount(result.items.filter((item) => item.unread).length);
      } catch (error) {
        console.error('[Messaging] Failed to load unread count.', error);
      }
    };

    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [auth, user?.uid]);

  return unreadCount;
}
