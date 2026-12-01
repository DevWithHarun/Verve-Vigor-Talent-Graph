'use client';

import { useState, useCallback } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import {
  collection, query, where, doc, setDoc, addDoc, updateDoc, getDoc, getDocs, documentId,
} from 'firebase/firestore';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Badge } from '@/shared/ui/badge';
import { Megaphone, Loader2, Users, MessageSquare } from 'lucide-react';
import { useToast } from '@/shared/hooks/use-toast';
import { trackEvent } from '@/shared/utils/analytics';
import { sendClubNotification } from '@/features/notifications';
import { smsSend } from '@/integrations/sms/useSMS';
import { clubGroupConvId } from '@/features/club';
import type { ClubMember } from '@/shared/types';

interface Props {
  open?: boolean;
  inline?: boolean;
  onClose?: () => void;
  onSent?: (convId: string) => void;
}

export function BroadcastDialog({ open = false, inline = false, onClose, onSent }: Props) {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const myMemberQuery = useMemoFirebase(() => (
    firestore && user?.uid
      ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid))
      : null
  ), [firestore, user?.uid]);
  const { data: myMemberships } = useCollection<ClubMember>(myMemberQuery);
  const myMembership = myMemberships?.find(membership => membership.status === 'active');
  // Derive clubId: prefer membership record, fallback to club_<uid> for club-role users
  const clubId = myMembership?.clubId ?? (user?.uid ? `club_${user.uid}` : undefined);

  const squadQuery = useMemoFirebase(() => (
    firestore && clubId
      ? query(collection(firestore, 'club_members'), where('clubId', '==', clubId), where('status', '==', 'active'))
      : null
  ), [firestore, clubId]);
  const { data: squadMembers } = useCollection<ClubMember>(squadQuery);

  const memberCount = squadMembers?.length ?? 0;

  const handleSend = useCallback(async () => {
    if (!firestore || !user?.uid || !clubId || !text.trim()) return;
    setSending(true);
    try {
      const now = new Date().toISOString();

      const clubSnap = await getDoc(doc(firestore, 'clubs', clubId));
      const clubData = clubSnap.data() as any;
      const clubName = clubData?.clubName || 'Club';

      const senderName = myMembership?.displayName || user.displayName || 'Club Admin';
      const senderRole = myMembership?.role || 'club';

      const convId = clubGroupConvId(clubId);

      const allMemberIds = [...new Set([
        user.uid,
        ...(squadMembers?.map(m => m.userId).filter(Boolean) ?? []),
      ])];

      const participantInfo: Record<string, { name: string; role: string }> = {
        [user.uid]: { name: senderName, role: senderRole },
      };
      squadMembers?.forEach(m => {
        if (m.userId) {
          participantInfo[m.userId] = {
            name: m.displayName || (m as any).firstName || 'Squad Member',
            role: m.role || 'athlete',
          };
        }
      });

      const convRef = doc(firestore, 'conversations', convId);
      const convSnap = await getDoc(convRef);

      // ── Step 1: Create or update the conversation FIRST ──
      // (message write rules check the parent conv doc — it must exist before the message write)
      if (!convSnap.exists()) {
        await setDoc(convRef, {
          type: 'group',
          clubId,
          name: `${clubName} Squad`,
          participants: allMemberIds,
          participantInfo,
          lastMessage: text.trim(),
          lastMessageAt: now,
          lastSenderId: user.uid,
          lastSenderName: senderName,
          updatedAt: now,
          createdAt: now,
        });
      } else {
        await updateDoc(convRef, {
          participants: allMemberIds,
          participantInfo,
          lastMessage: text.trim(),
          lastMessageAt: now,
          lastSenderId: user.uid,
          lastSenderName: senderName,
          updatedAt: now,
        });
      }

      // ── Step 2: Write the message (conv doc now exists, rules will pass) ──
      await addDoc(collection(firestore, 'conversations', convId, 'messages'), {
        senderId: user.uid,
        senderName,
        senderRole,
        content: text.trim(),
        timestamp: now,
        isDeleted: false,
        isPinned: true,
        type: 'announcement',
      });

      // ── Step 3: Push notifications ──
      sendClubNotification({
        firestore,
        clubId,
        title: `📢 ${clubName} — Announcement`,
        body: text.trim().length > 100 ? text.trim().slice(0, 100) + '…' : text.trim(),
        url: `/club-dashboard/messages?conv=${convId}`,
        tag: 'club-announcement',
        sentBy: user.uid,
      }).catch(() => {});

      // ── Step 4: SMS — batch-fetch phones from users collection ──
      const memberIdsToSms = (squadMembers ?? [])
        .map(m => m.userId)
        .filter((id): id is string => Boolean(id) && id !== user.uid);

      if (memberIdsToSms.length > 0) {
        try {
          // Firestore 'in' queries max 30 items — chunk if needed
          const chunks: string[][] = [];
          for (let i = 0; i < memberIdsToSms.length; i += 30) {
            chunks.push(memberIdsToSms.slice(i, i + 30));
          }
          const phones: string[] = [];
          for (const chunk of chunks) {
            const snap = await getDocs(
              query(collection(firestore, 'users'), where(documentId(), 'in', chunk))
            );
            snap.forEach(d => {
              const phone = (d.data() as any).phone;
              if (phone) phones.push(phone);
            });
          }
          if (phones.length > 0) {
            smsSend('announcement', {
              phones,
              clubName,
              senderName,
              message: text.trim(),
            });
          }
        } catch (smsErr) {
          console.error('[BroadcastDialog] SMS lookup failed:', smsErr);
        }
      }

      // ── Step 5: In-app notifications ──
      for (const member of squadMembers ?? []) {
        if (member.userId && member.userId !== user.uid) {
          const memberRole = member.role || 'athlete';
          const alertUrl = memberRole === 'coach'
            ? '/coach-dashboard/alerts'
            : memberRole === 'analyst'
            ? '/analyst-dashboard'
            : memberRole === 'scout'
            ? '/scout-dashboard'
            : '/';
          addDoc(collection(firestore, 'notifications', member.userId, 'items'), {
            type: 'club_announcement',
            actorName: clubName,
            actorRole: 'club',
            message: text.trim().length > 120 ? text.trim().slice(0, 120) + '…' : text.trim(),
            conversationId: convId,
            url: alertUrl,
            isRead: false,
            createdAt: now,
          }).catch(() => {});
        }
      }

      trackEvent('broadcast_sent', { recipient_count: memberCount });
      toast({
        title: '📢 Broadcast sent!',
        description: `Message delivered to ${memberCount} squad member${memberCount !== 1 ? 's' : ''}.`,
      });
      setText('');
      onSent?.(convId);
      onClose?.();
    } catch (err: any) {
      console.error('[BroadcastDialog]', err);
      toast({ variant: 'destructive', title: 'Failed to send', description: err?.message || 'Please try again.' });
    } finally {
      setSending(false);
    }
  }, [firestore, user, clubId, text, myMembership, squadMembers, memberCount, onSent, onClose, toast]);

  if (inline) {
    return (
      <div className="space-y-3 rounded-2xl border border-[#E3EAEF] bg-white p-4 dark:border-slate-800 dark:bg-[#111C25]">
        <label htmlFor="club-announcement" className="text-xs font-bold text-[#5B6B7A] dark:text-slate-400">
          New announcement
        </label>
        <Input
          id="club-announcement"
          value={text}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') void handleSend();
          }}
          placeholder="e.g. Training moved to 4 pm Thursday"
          maxLength={1000}
          className="h-11 rounded-xl border-[#E3EAEF] bg-[#F3F6F8] dark:border-slate-700 dark:bg-[#0A1218]"
        />
        <Button
          onClick={() => void handleSend()}
          disabled={!text.trim() || sending || !clubId}
          className="w-full gap-2 rounded-xl bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#00A17F]"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
          {sending ? 'Sending…' : `Send to ${memberCount} members`}
        </Button>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose?.(); }}>
      <DialogContent className="bg-[#111827] border border-[#1E293B] text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-black uppercase tracking-tight text-base">
            <div className="h-8 w-8 rounded-lg bg-[#00C853]/15 flex items-center justify-center">
              <Megaphone className="h-4 w-4 text-[#00C853]" />
            </div>
            Broadcast to Squad
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1C2333] border border-[#1E293B]">
            <Users className="h-4 w-4 text-[#94A3B8] shrink-0" />
            <p className="text-sm text-[#94A3B8]">
              Sending to{' '}
              <span className="font-black text-white">{memberCount} squad member{memberCount !== 1 ? 's' : ''}</span>
            </p>
            <div className="ml-auto flex items-center gap-1">
              <Badge className="bg-[#00C853]/20 text-[#00C853] border-none font-black text-[9px] h-4 px-1.5">
                + Push
              </Badge>
              <Badge className="bg-blue-500/20 text-blue-400 border-none font-black text-[9px] h-4 px-1.5">
                + SMS
              </Badge>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">Message</label>
            <Textarea
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSend();
              }}
              placeholder="Type your announcement to the entire squad…"
              className="bg-[#1C2333] border-[#1E293B] text-white placeholder:text-[#4B5563] focus:border-[#00C853] resize-none min-h-[120px] text-sm"
              maxLength={1000}
            />
            <p className="text-[10px] text-[#4B5563] text-right">{text.length}/1000</p>
          </div>

          <p className="text-[10px] text-[#4B5563]">
            Posts a pinned message in the club group chat, sends a push notification, and texts every squad member who has a phone number on file.
          </p>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={handleSend}
            disabled={!text.trim() || sending || !clubId}
            className="w-full bg-[#00C853] hover:bg-[#00C853]/90 text-black font-black text-xs uppercase gap-2 h-11"
          >
            {sending
              ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</>
              : <><Megaphone className="h-4 w-4" /> Send to All</>
            }
          </Button>
          <Button
            variant="outline"
            onClick={() => onClose?.()}
            className="w-full border-[#1E293B] text-[#94A3B8] hover:text-white font-black text-xs uppercase h-11"
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
