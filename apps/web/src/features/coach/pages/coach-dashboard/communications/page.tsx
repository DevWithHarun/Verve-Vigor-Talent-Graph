'use client';

import { MessagesHub } from '@/features/messaging';

export default function CoachCommunicationsPage() {
  return (
    <div className="space-y-5 pb-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight uppercase">Communications</h1>
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          Club group chat &amp; direct messages
        </p>
      </div>
      <div style={{ height: 'calc(100dvh - 220px)', minHeight: '500px' }}>
        <MessagesHub />
      </div>
    </div>
  );
}
