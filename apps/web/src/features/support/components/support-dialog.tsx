'use client';

import { useState, useRef, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import { doc, collection, query, orderBy, where, addDoc, getFirestore } from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/integrations/firebase/non-blocking-updates';
import type { SupportThread, SupportMessage, UserAccount } from '@/shared/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/dialog";
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import {
  Headphones, Send, Loader2, ChevronRight, ArrowLeft,
  Clock, Mail, Phone, Plus, MessageSquare, CheckCircle2, Tag, Search
} from 'lucide-react';
import { cn } from '@/shared/utils/utils';
import { format } from 'date-fns';
import { useToast } from '@/shared/hooks/use-toast';
import { queueTicketConfirmationEmailFirebase } from '@/integrations/email/firebase-mail';

interface SupportDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

type View = 'menu' | 'new-ticket' | 'my-tickets' | 'ticket-chat';

const TAG_OPTIONS = ['billing', 'verification', 'technical', 'onboarding', 'other'];
const PRIORITY_SLA: Record<string, number> = { high: 1, medium: 4, low: 24 };

export function SupportDialog({ open: externalOpen, onOpenChange: externalOnOpenChange, trigger }: SupportDialogProps = {}) {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [internalOpen, setInternalOpen] = useState(false);
  const [view, setView] = useState<View>('menu');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isGuest = !user;
  // New ticket form state (guest-capable)
  const [form, setForm] = useState({
    subject: '',
    message: '',
    priority: 'medium',
    tag: 'technical',
    guestName: '',
    guestEmail: '',
    guestPhone: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [lastCreatedTicketCode, setLastCreatedTicketCode] = useState<string | null>(null);

  const isControlled = externalOpen !== undefined;
  const isOpen = isControlled ? externalOpen : internalOpen;
  const setIsOpen = (val: boolean) => {
    if (isControlled) externalOnOpenChange?.(val);
    else setInternalOpen(val);
  };

  // Fetch this user's tickets
  const ticketsQuery = useMemoFirebase(() => (
    firestore && user
      ? query(collection(firestore, 'support_tickets'), where('senderUserId', '==', user.uid), orderBy('updatedAt', 'desc'))
      : null
  ), [firestore, user?.uid]);
  const { data: myTickets, isLoading: ticketsLoading } = useCollection<any>(ticketsQuery);

  // Fetch messages for selected ticket
  const messagesQuery = useMemoFirebase(() => (
    firestore && selectedTicketId
      ? query(collection(firestore, 'support_tickets', selectedTicketId, 'messages'), orderBy('sentAt', 'asc'))
      : null
  ), [firestore, selectedTicketId]);
  const { data: messages, isLoading: msgsLoading } = useCollection<any>(messagesQuery);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleReset = () => {
    setView('menu');
    setSelectedTicketId(null);
    setReplyText('');
    setSubmitted(false);
    setForm({ subject: '', message: '', priority: 'medium', tag: 'technical', guestName: '', guestEmail: '', guestPhone: '' });
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) return;
    if (isGuest && !form.guestEmail.trim()) return;
    if (isGuest && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guestEmail.trim())) return;
    setSubmitting(true);

    try {
      const idToken = user ? await user.getIdToken() : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
      const senderEmail = isGuest ? form.guestEmail.trim() : (user?.email ?? '');
      const senderName = isGuest ? (form.guestName.trim() || form.guestEmail.trim().split('@')[0] || 'Guest') : (user?.displayName ?? user?.email ?? 'User');

      // Try API (Vercel/Functions). Static Hosting returns HTML -> fallback to Firestore SDK.
      try {
        const res = await fetch('/api/support/tickets', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            senderEmail,
            senderName,
            senderPhone: isGuest ? form.guestPhone.trim() || null : null,
            subject: form.subject,
            message: form.message,
            priority: form.priority,
            tag: form.tag,
            source: isGuest ? 'public_guest' : 'in_app',
          }),
        });
        const text = await res.text();
        const isHtml = text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html');
        if (isHtml) throw new Error('API_HTML_FALLBACK');
        let j: any = {};
        try { j = text ? JSON.parse(text) : {}; } catch { throw new Error(text.slice(0, 200) || `HTTP ${res.status}`); }
        if (!res.ok) throw new Error(j?.error || j?.details || `Failed to submit (${res.status})`);
        
        const code = j?.ticketCode || (j?.ticketId ? `TG-${j.ticketId.slice(0, 6).toUpperCase()}` : `TG-${Date.now().toString().slice(-5)}`);
        setLastCreatedTicketCode(code);
        
        setSubmitted(true);
      } catch (apiErr: any) {
        const msg = apiErr?.message || '';
        const isHtmlFallback = msg === 'API_HTML_FALLBACK' || msg.includes('<!DOCTYPE') || msg.includes('Unexpected token');
        if (isHtmlFallback || msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
          // Fallback: direct Firestore (Hosting has no /api) — use getFirestore() if hook is null
          const db = firestore || (() => { try { return getFirestore(); } catch { return null; } })();
          if (!db) {
            console.error('[SupportDialog] Firestore unavailable for fallback', apiErr);
            toast({ variant: 'destructive', title: 'Could not create ticket', description: 'Firestore not ready — please refresh and try again' });
            return;
          }
          console.warn('[SupportDialog] API unavailable, fallback to Firestore', msg);
          const now = new Date().toISOString();
          const slaHours = form.priority === 'high' ? 1 : form.priority === 'medium' ? 4 : 24;
          const slaDeadline = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();
          const fallbackCode = `TG-${Math.floor(10000 + Math.random() * 90000)}`;
          setLastCreatedTicketCode(fallbackCode);

          const ticketRef = await addDoc(collection(db as any, 'support_tickets'), {
            ticketCode: fallbackCode,
            senderUserId: user?.uid || 'anonymous',
            senderEmail,
            senderName,
            name: senderName,
            email: senderEmail,
            senderPhone: isGuest ? form.guestPhone.trim() || null : null,
            source: isGuest ? 'public_guest' : 'in_app',
            subject: form.subject,
            status: 'open',
            priority: form.priority,
            tags: [form.tag],
            assignedAgentId: null,
            slaDeadline,
            csatRating: null,
            accountProvisioned: false,
            provisionedUserId: null,
            lastMessage: form.message.slice(0, 100),
            createdAt: now,
            updatedAt: now,
            isAnonymous: isGuest,
          });
          await addDoc(collection(db as any, 'support_tickets', ticketRef.id, 'messages'), {
            senderType: 'user',
            senderName,
            body: form.message,
            sentVia: isGuest ? 'public_guest' : 'in_app',
            sentAt: now,
          });

          // Queue confirmation & tracking email into Firebase Firestore `mail` collection
          queueTicketConfirmationEmailFirebase(db as any, {
            ticketId: ticketRef.id,
            ticketCode: fallbackCode,
            senderName,
            senderEmail,
            subject: form.subject,
            message: form.message,
            category: form.tag,
            priority: form.priority,
          }).catch(err => console.warn('[SupportDialog] Firebase mail queue error:', err));
          void fetch('/api/support/notify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ticketId: ticketRef.id,
              ticketCode: fallbackCode,
              senderEmail,
              senderName,
              subject: form.subject,
              message: form.message,
              priority: form.priority,
              category: form.tag,
            }),
          }).then(response => {
            if (!response.ok) console.warn('[SupportDialog] Support notification was not queued:', response.status);
          }).catch(error => console.warn('[SupportDialog] Support notification request failed:', error));

          setSubmitted(true);
        } else {
          console.error('[SupportDialog] ticket submit failed', apiErr);
          const friendly = msg.includes('<!DOCTYPE') ? 'Server temporarily unavailable — please try again or email billionaireomenda@gmail.com' : msg;
          toast({ variant: 'destructive', title: 'Failed to create ticket', description: friendly || 'Please try again.' });
          return;
        }
      } finally {
        setSubmitting(false);
      }
      return;
    } catch (err: any) {
      console.error('[SupportDialog] ticket submit failed', err);
      toast({ variant: 'destructive', title: 'Failed to create ticket', description: err?.message || 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestore || !user || !selectedTicketId || !replyText.trim()) return;
    setSending(true);
    const now = new Date().toISOString();

    await addDoc(collection(firestore, 'support_tickets', selectedTicketId, 'messages'), {
      senderType: 'user',
      senderName: user.displayName ?? user.email ?? 'User',
      body: replyText,
      sentVia: 'in_app',
      sentAt: now,
    });

    setDocumentNonBlocking(
      doc(firestore, 'support_tickets', selectedTicketId),
      { status: 'pending_internal', updatedAt: now, lastMessage: replyText.slice(0, 100) },
      { merge: true }
    );

    setReplyText('');
    setSending(false);
  };

  const openTicket = (ticketId: string) => {
    setSelectedTicketId(ticketId);
    setView('ticket-chat');
  };

  const selectedTicket = myTickets?.find((t: any) => t.id === selectedTicketId);

  const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    open: { label: 'Open', color: 'text-blue-500' },
    pending_user: { label: 'Awaiting Your Reply', color: 'text-amber-500' },
    pending_internal: { label: 'Under Review', color: 'text-purple-500' },
    resolved: { label: 'Resolved', color: 'text-green-500' },
    closed: { label: 'Closed', color: 'text-muted-foreground' },
  };

  const getHeaderContent = () => {
    switch (view) {
      case 'new-ticket': return { title: 'New Support Request', desc: 'Describe your issue and we\'ll get back to you.' };
      case 'my-tickets': return { title: 'My Requests', desc: 'Track your open and past support tickets.' };
      case 'ticket-chat': return { title: selectedTicket?.subject ?? 'Conversation', desc: selectedTicket?.status ? STATUS_LABELS[selectedTicket.status]?.label : '' };
      default: return { title: 'Platform Support', desc: 'How can we help you today?' };
    }
  };

  const { title, desc } = getHeaderContent();
  const canGoBack = view !== 'menu';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) handleReset(); }}>
      {!isControlled && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button variant="outline" size="sm" className="gap-2 w-full justify-start">
              <Headphones className="h-4 w-4" />
              Contact Support
            </Button>
          )}
        </DialogTrigger>
      )}

      <DialogContent className="sm:max-w-[460px] h-[580px] flex flex-col p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-5 border-b bg-muted/20 shrink-0">
          <div className="flex items-center gap-2">
            {canGoBack && (
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => view === 'ticket-chat' ? setView('my-tickets') : handleReset()}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <div className="min-w-0">
              <DialogTitle className="flex items-center gap-2 text-base">
                <Headphones className="h-4 w-4 text-primary shrink-0" />
                {title}
              </DialogTitle>
              {desc && <DialogDescription className="text-xs mt-0.5 truncate">{desc}</DialogDescription>}
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col min-h-0">

          {/* MENU */}
          {view === 'menu' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {/* Direct contact */}
              <div className="p-3 rounded-xl border bg-muted/30 space-y-2">
                <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">Direct Contact</p>
                <a href="mailto:billionaireomenda@gmail.com" className="flex items-center gap-2 text-sm font-semibold hover:text-primary transition-colors">
                  <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                  billionaireomenda@gmail.com
                </a>
                <a href="tel:+254727946012" className="flex items-center gap-2 text-sm font-semibold hover:text-primary transition-colors">
                  <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
                  +254 727 946 012
                </a>
              </div>

              {/* Actions */}
              <div className="space-y-2">
                <button
                  onClick={() => setView('new-ticket')}
                  className="w-full flex items-center gap-3 p-4 rounded-xl border bg-background hover:bg-muted/50 transition-colors text-left group"
                >
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Plus className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold">Open a Support Ticket</p>
                    <p className="text-xs text-muted-foreground">Report an issue · billing · account help</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0" />
                </button>

                <button
                  onClick={() => setView('my-tickets')}
                  className="w-full flex items-center gap-3 p-4 rounded-xl border bg-background hover:bg-muted/50 transition-colors text-left group"
                >
                  <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                    <MessageSquare className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold">My Requests</p>
                    <p className="text-xs text-muted-foreground">
                      {isGuest ? 'Sign in to view history' : ticketsLoading ? 'Loading…' : myTickets?.length ? `${myTickets.length} ticket${myTickets.length !== 1 ? 's' : ''}` : 'No open tickets'}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* NEW TICKET FORM */}
          {view === 'new-ticket' && (
            submitted ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
                <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-green-500" />
                </div>
                <div>
                  <p className="font-black text-lg">Ticket submitted successfully!</p>
                  {lastCreatedTicketCode && (
                    <div className="my-2 inline-block bg-primary/10 border border-primary/20 text-primary px-3 py-1 rounded-lg font-mono font-bold text-sm">
                      Reference #{lastCreatedTicketCode}
                    </div>
                  )}
                  <p className="text-sm text-muted-foreground mt-1">
                    📧 A confirmation email with your <strong>Live Tracking Link</strong> has been dispatched to <strong>{isGuest ? form.guestEmail : (user?.email || 'your email')}</strong>.
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Our team will review your request within {PRIORITY_SLA[form.priority]}h. You can track real-time progress and Superadmin responses anytime.
                  </p>
                </div>
                {isGuest ? (
                  <div className="flex flex-col sm:flex-row gap-2 w-full justify-center">
                    {lastCreatedTicketCode && (
                      <Button
                        onClick={() => {
                          const url = `${window.location.origin}/?trackTicket=${lastCreatedTicketCode}`;
                          navigator.clipboard?.writeText(url);
                          toast({ title: 'Tracking Link Copied!', description: `Direct link: ${url}` });
                        }}
                        size="sm"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
                      >
                        <Search className="h-3.5 w-3.5 mr-2" />
                        Copy Live Tracking Link
                      </Button>
                    )}
                    <Button onClick={handleReset} size="sm" variant="outline">
                      Done
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button onClick={() => setView('my-tickets')} size="sm">
                      <MessageSquare className="h-3.5 w-3.5 mr-2" />View My Tickets
                    </Button>
                    <Button onClick={handleReset} size="sm" variant="outline">
                      Done
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitTicket} className="flex-1 overflow-y-auto p-4 space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Subject *</label>
                  <Input
                    value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                    placeholder="Briefly describe your issue"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Category</label>
                    <Select value={form.tag} onValueChange={v => setForm(f => ({ ...f, tag: v }))}>
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TAG_OPTIONS.map(t => (
                          <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Priority</label>
                    <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                      <SelectTrigger className="h-9 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High (urgent)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Describe the issue *</label>
                  <Textarea
                    value={form.message}
                    onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                    placeholder="Include as much detail as possible — what happened, what you expected, any error messages…"
                    rows={5}
                    required
                  />
                </div>
                {isGuest && (
                  <div className="space-y-3 p-3 rounded-xl border bg-amber-50/50">
                    <p className="text-[11px] font-black uppercase tracking-widest text-amber-700">Your contact — no login needed</p>
                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Your email *</label>
                      <Input
                        type="email"
                        value={form.guestEmail}
                        onChange={e => setForm(f => ({ ...f, guestEmail: e.target.value }))}
                        placeholder="you@email.com"
                        required
                      />
                      <p className="text-[11px] text-muted-foreground mt-1">We’ll reply here.</p>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Your name (optional)</label>
                      <Input
                        value={form.guestName}
                        onChange={e => setForm(f => ({ ...f, guestName: e.target.value }))}
                        placeholder="Jane Doe"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 block">Phone (optional — SMS follow-up)</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          value={form.guestPhone}
                          onChange={e => setForm(f => ({ ...f, guestPhone: e.target.value }))}
                          placeholder="0712 345 678 or +254712345678"
                          className="pl-8"
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">Get SMS with ref + reply alerts via BulkSMS.</p>
                    </div>
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={submitting || !form.subject.trim() || !form.message.trim() || (isGuest && !form.guestEmail.trim())}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                  Submit Ticket
                </Button>
              </form>
            )
          )}

          {/* MY TICKETS LIST */}
          {view === 'my-tickets' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {isGuest ? (
                <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                  <MessageSquare className="h-10 w-10 opacity-20" />
                  <p className="text-sm font-bold">Sign in to track tickets</p>
                  <p className="text-xs text-muted-foreground">Guests get email replies. Sign in to see history and chat live.</p>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setView('new-ticket')}>
                      <Plus className="h-3.5 w-3.5 mr-1.5" />Submit as guest
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setView('menu')}>
                      Back
                    </Button>
                  </div>
                </div>
              ) : ticketsLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="animate-spin" /></div>
              ) : !myTickets?.length ? (
                <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                  <MessageSquare className="h-10 w-10 opacity-20" />
                  <p className="text-sm font-bold">No support tickets yet</p>
                  <p className="text-xs text-muted-foreground">Open a ticket and we'll respond within a few hours.</p>
                  <Button size="sm" variant="outline" onClick={() => setView('new-ticket')}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />Open a ticket
                  </Button>
                </div>
              ) : (
                <>
                  <Button size="sm" variant="outline" className="w-full mb-1" onClick={() => setView('new-ticket')}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />New ticket
                  </Button>
                  {myTickets.map((ticket: any) => {
                    const sc = STATUS_LABELS[ticket.status] ?? { label: ticket.status, color: 'text-muted-foreground' };
                    return (
                      <button
                        key={ticket.id}
                        onClick={() => openTicket(ticket.id)}
                        className="w-full text-left p-3 rounded-xl border bg-background hover:bg-muted/50 transition-colors group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold leading-tight truncate">{ticket.subject}</p>
                          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0 mt-0.5" />
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 truncate">{ticket.lastMessage || 'No messages yet'}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className={cn('text-[10px] font-bold', sc.color)}>{sc.label}</span>
                          <span className="text-[10px] text-muted-foreground">·</span>
                          <span className="text-[10px] text-muted-foreground capitalize">{ticket.priority}</span>
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* TICKET CHAT */}
          {view === 'ticket-chat' && selectedTicket && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3" ref={scrollRef as any}>
                {msgsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div>
                ) : !messages?.length ? (
                  <p className="text-center text-xs text-muted-foreground py-8">No messages yet.</p>
                ) : messages.map((msg: any) => {
                  const isUser = msg.senderType === 'user';
                  return (
                    <div key={msg.id} className={cn('flex flex-col', isUser ? 'items-end' : 'items-start')}>
                      <p className="text-[10px] text-muted-foreground mb-0.5 px-1">
                        {isUser ? 'You' : (msg.senderName || 'Support Agent')}
                      </p>
                      <div className={cn(
                        'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                        isUser ? 'bg-primary text-primary-foreground' : 'bg-muted'
                      )}>
                        {msg.body}
                      </div>
                      <span className="text-[10px] text-muted-foreground mt-1 px-1">
                        {msg.sentAt ? format(new Date(msg.sentAt), 'p') : ''}
                      </span>
                    </div>
                  );
                })}
              </div>

              {selectedTicket.status === 'resolved' || selectedTicket.status === 'closed' ? (
                <div className="p-4 border-t bg-muted/10 text-center">
                  <p className="text-xs text-muted-foreground flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                    This ticket is {selectedTicket.status}. Open a new ticket if you need further help.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleReply} className="p-3 border-t bg-background flex gap-2 shrink-0">
                  <Input
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    placeholder="Add a reply…"
                    className="flex-1"
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleReply(e as any); } }}
                  />
                  <Button type="submit" size="icon" disabled={!replyText.trim() || sending}>
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
