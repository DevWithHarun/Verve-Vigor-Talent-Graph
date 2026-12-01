'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Megaphone, MessageSquare, Plus, Search, Send, Shield, UserPlus, Users } from 'lucide-react';
import { useAuth, useUser } from '@/integrations/firebase';
import { useParams, useRouter } from '@/shared/utils/navigation';
import { MESSAGING_SECURITY_COPY } from '@workspace/messaging';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/shared/ui/sheet';

type ConversationType = 'direct' | 'team' | 'announcement' | 'request';

interface InboxItem {
  id: string;
  title: string;
  type: ConversationType;
  preview: string;
  lastMessageAt?: unknown;
  unread?: boolean;
  status?: string;
}

interface Conversation {
  id: string;
  type: ConversationType;
  memberIds: string[];
  supervisorIds?: string[];
  minorInvolved?: boolean;
  status: string;
  title?: string;
  lastMessagePreview?: string;
  requesterId?: string;
  recipientId?: string;
  name?: string;
  participants?: string[];
  participantInfo?: Record<string, { name?: string }>;
}

interface MessageItem {
  id: string;
  senderId: string;
  text: string;
  createdAt?: unknown;
  deleted?: boolean;
  failed?: boolean;
}

interface ContactItem {
  uid: string;
  clubId: string;
  name: string;
  role: string;
  photoUrl?: string;
  allowed: boolean;
  mode: 'direct' | 'request' | 'denied';
  reason: string;
}

interface TeamRoom {
  id: string;
  name: string;
  clubId: string;
  conversationId: string;
}

const FILTERS: { key: 'all' | ConversationType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'direct', label: 'Direct' },
  { key: 'team', label: 'Teams' },
  { key: 'announcement', label: 'Announcements' },
  { key: 'request', label: 'Requests' },
];

const typeIcons = {
  direct: MessageSquare,
  team: Users,
  announcement: Megaphone,
  request: UserPlus,
};

export function MessagingPage() {
  const { user } = useUser();
  const auth = useAuth();
  const router = useRouter();
  const params = useParams<{ conversationId?: string }>();
  const [filter, setFilter] = useState<'all' | ConversationType>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<InboxItem[]>([]);
  const [teamRooms, setTeamRooms] = useState<TeamRoom[]>([]);
  const [currentRole, setCurrentRole] = useState('');
  const [currentClubIds, setCurrentClubIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [selectedContact, setSelectedContact] = useState<ContactItem | null>(null);
  const [draft, setDraft] = useState('');
  const [requestDraft, setRequestDraft] = useState('');
  const [securityOpen, setSecurityOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [isSendingAnnouncement, setIsSendingAnnouncement] = useState(false);
  const [sendError, setSendError] = useState('');
  const [listError, setListError] = useState('');
  const [contactError, setContactError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<MessageItem | null>(null);
  const messagingEnabled = import.meta.env.VITE_FEATURE_NEW_MESSAGING !== 'false';

  useEffect(() => {
    if (!user) return;
    let active = true;
    const refresh = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) throw new Error('Sign in again to load messages.');
        const response = await fetch('/api/messaging/conversations', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json().catch(() => ({})) as {
          items?: unknown;
          currentUser?: { role?: string; clubIds?: string[] };
          error?: string;
          message?: string;
        };
        if (!response.ok) throw new Error(result.error || result.message || 'Could not load conversations.');
        if (!Array.isArray(result.items)) throw new Error('Messaging service returned an invalid conversation list.');
        if (active) {
          setItems(result.items);
          setCurrentRole(result.currentUser?.role || '');
          setCurrentClubIds(result.currentUser?.clubIds || []);
          setListError('');
        }
      } catch (error) {
        if (active) setListError(error instanceof Error ? error.message : 'Could not load conversations.');
      }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [auth, user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const refresh = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) throw new Error('Sign in again to load club teams.');
        const response = await fetch('/api/messaging/teams', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || result.message || 'Could not load club teams.');
        if (!Array.isArray(result.items)) throw new Error('Messaging service returned an invalid team list.');
        if (active) setTeamRooms(result.items);
      } catch (error) {
        if (active) setListError(error instanceof Error ? error.message : 'Could not load club teams.');
      }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [auth, user]);

  useEffect(() => {
    if (!params?.conversationId || !user) {
      setConversation(null);
      setMessages([]);
      return;
    }
    const conversationId = params.conversationId;
    let active = true;
    const refresh = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) throw new Error('Sign in again to open this conversation.');
        const response = await fetch(`/api/messaging/conversations/${encodeURIComponent(conversationId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || 'Could not load this conversation.');
        }
        const result = await response.json() as { conversation: Conversation; messages: MessageItem[] };
        if (active) {
          setConversation(result.conversation);
          setMessages(result.messages);
          setListError('');
        }
      } catch (error) {
        if (active) setListError(error instanceof Error ? error.message : 'Could not load this conversation.');
      }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [auth, params?.conversationId, user]);

  useEffect(() => {
    if (!params?.conversationId || !user) return;
    void (async () => {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      await fetch('/api/messaging/conversations/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId: params.conversationId }),
      }).catch(() => undefined);
    })();
  }, [auth, params?.conversationId, user]);

  const existingTeamIds = useMemo(() => new Set(items.filter((item) => item.type === 'team').map((item) => item.id)), [items]);
  const availableTeamRooms = useMemo(
    () => teamRooms.filter((team) => !existingTeamIds.has(team.conversationId)),
    [existingTeamIds, teamRooms],
  );
  const counts = useMemo(() => {
    const result: Record<'all' | ConversationType, number> = {
      all: items.length,
      direct: 0,
      team: items.filter((item) => item.type === 'team').length + availableTeamRooms.length,
      announcement: 0,
      request: 0,
    };
    items.forEach((item) => { result[item.type] += 1; });
    return result;
  }, [availableTeamRooms.length, items]);

  const visibleItems = useMemo(() => items.filter((item) => {
    const matchesFilter = filter === 'all' || item.type === filter;
    const matchesSearch = !search.trim()
      || item.title.toLowerCase().includes(search.toLowerCase())
      || item.preview.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  }), [filter, items, search]);
  const visibleTeamRooms = useMemo(() => (
    filter === 'team'
      ? availableTeamRooms.filter((team) => !search.trim() || team.name.toLowerCase().includes(search.toLowerCase()))
      : []
  ), [availableTeamRooms, filter, search]);

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || !params?.conversationId || text.length > 2000) return;
    setSendError('');
    const localMessage: MessageItem = {
      id: `local-${Date.now()}`,
      senderId: user?.uid || '',
      text,
    };
    setPendingMessage(localMessage);
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setSendError('Could not send. Check your connection and retry.');
      return;
    }
    try {
      const response = await fetch('/api/messaging/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId: params.conversationId, text }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Could not send message.');
      }
      setDraft('');
      setPendingMessage(null);
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Could not send. Retry.');
      setPendingMessage({ ...localMessage, failed: true });
    }
  };

  const openNewMessage = async () => {
    setNewOpen(true);
    setSelectedContact(null);
    setRequestDraft('');
    setContactError('');
    setIsLoadingContacts(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in again to search contacts.');
      const response = await fetch('/api/messaging/contacts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not load contacts.');
      setContacts(result.items || []);
    } catch (error) {
      setContactError(error instanceof Error ? error.message : 'Could not load contacts.');
    } finally {
      setIsLoadingContacts(false);
    }
  };

  const sendAnnouncement = async () => {
    const text = announcementDraft.trim();
    const clubId = teamRooms[0]?.clubId || currentClubIds[0];
    if (!text || text.length > 2000 || !clubId) {
      setAnnouncementError(!clubId ? 'No club is available for this account.' : 'Enter an announcement of up to 2,000 characters.');
      return;
    }
    setIsSendingAnnouncement(true);
    setAnnouncementError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in again to send an announcement.');
      const response = await fetch('/api/messaging/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ clubId, audience: 'club', text, source: 'manual' }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not send this announcement.');
      setAnnouncementDraft('');
      setAnnouncementOpen(false);
      setFilter('announcement');
      router.push(`/messages/${result.conversationId}`);
    } catch (error) {
      setAnnouncementError(error instanceof Error ? error.message : 'Could not send this announcement.');
    } finally {
      setIsSendingAnnouncement(false);
    }
  };
  const isClubAdmin = currentRole === 'admin' || currentRole === 'club';

  const startConversation = async () => {
    if (!selectedContact) return;
    const request = selectedContact.mode === 'request';
    const text = requestDraft.trim();
    if (request && (!text || text.length > 500)) {
      setRequestError('Write an introduction of up to 500 characters.');
      return;
    }
    setIsCreatingConversation(true);
    setRequestError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in again to start a conversation.');
      const response = await fetch('/api/messaging/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          recipientId: selectedContact.uid,
          clubId: selectedContact.clubId,
          type: request ? 'request' : 'direct',
          ...(request ? { text } : {}),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not start this conversation.');
      setNewOpen(false);
      router.push(`/messages/${result.conversationId}`);
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Could not start this conversation.');
    } finally {
      setIsCreatingConversation(false);
    }
  };

  const handleRequestAction = async (action: 'accept' | 'decline' | 'block') => {
    if (!params?.conversationId) return;
    setRequestError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in again to respond.');
      const response = await fetch('/api/messaging/requests/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId: params.conversationId, action }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not update this request.');
      if (action !== 'accept') router.push('/messages');
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Could not update this request.');
    }
  };

  const isMobileThread = Boolean(params?.conversationId);

  if (!messagingEnabled) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-sm text-muted-foreground">
        Messaging is not enabled.
      </main>
    );
  }

  const requestRecipient = conversation?.type === 'request'
    && conversation.status === 'pending'
    && conversation.recipientId === user?.uid;
  const requestSender = conversation?.type === 'request'
    && conversation.status === 'pending'
    && conversation.requesterId === user?.uid;
  const displayTitle = conversation?.title
    || (conversation?.participants
      ? conversation.participantInfo?.[conversation.participants.find((uid) => uid !== user?.uid) || '']?.name
      : undefined)
    || conversation?.name
    || 'Conversation';
  const visibleMessages = pendingMessage ? [...messages, pendingMessage] : messages;

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex h-dvh max-w-[980px] flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
          {isMobileThread && (
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Back to conversations" onClick={() => router.push('/messages')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <h1 className="flex-1 text-base font-extrabold">Messages</h1>
          <Button variant="outline" className="gap-2" onClick={() => void openNewMessage()}>
            <Plus className="h-4 w-4" />
            New
          </Button>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className={`${isMobileThread ? 'hidden md:flex' : 'flex'} w-full flex-col border-r border-border md:w-[340px] md:shrink-0`}>
            <div className="px-3 pt-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search conversations and people" aria-label="Search conversations and people" />
              </div>
              <div className="flex gap-2 overflow-x-auto py-3" aria-label="Conversation filters">
                {FILTERS.map((item) => (
                  <Button
                    key={item.key}
                    variant={filter === item.key ? 'default' : 'outline'}
                    className="h-9 shrink-0 rounded-full"
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label} {counts[item.key] > 0 ? counts[item.key] : ''}
                  </Button>
                ))}
              </div>
              {filter === 'announcement' && isClubAdmin ? (
                <Button className="mb-3 w-full gap-2" onClick={() => { setAnnouncementError(''); setAnnouncementOpen(true); }}>
                  <Megaphone className="h-4 w-4" /> Broadcast announcement
                </Button>
              ) : null}
              {filter === 'request' && currentRole === 'scout' ? (
                <Button variant="outline" className="mb-3 w-full gap-2" onClick={() => void openNewMessage()}>
                  <UserPlus className="h-4 w-4" /> New athlete request
                </Button>
              ) : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              {listError && (
                <div role="alert" className="mb-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {listError}
                </div>
              )}
              {visibleItems.length === 0 && visibleTeamRooms.length === 0 ? (
                <div className="mt-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  {MESSAGING_SECURITY_COPY.emptyList}
                </div>
              ) : (
                <>
                  {visibleTeamRooms.map((team) => (
                    <button
                      key={team.conversationId}
                      type="button"
                      className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-transparent px-2 py-2 text-left hover:border-border hover:bg-accent"
                      onClick={() => router.push(`/messages/${team.conversationId}`)}
                    >
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                        <Users className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold">{team.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">Team room · Open conversation</span>
                      </span>
                    </button>
                  ))}
                  {visibleItems.map((item) => {
                const Icon = typeIcons[item.type];
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-transparent px-2 py-2 text-left hover:border-border hover:bg-accent"
                    onClick={() => router.push(`/messages/${item.id}`)}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold">{item.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.preview}</span>
                    </span>
                    {item.unread && <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-label="Unread" />}
                  </button>
                );
                  })}
                </>
              )}
            </div>
          </aside>

          <section className={`${isMobileThread ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
            {!conversation ? (
              <div className="grid flex-1 place-items-center px-6 text-center text-sm text-muted-foreground">
                Select a conversation
              </div>
            ) : (
              <>
                <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold">{displayTitle}</p>
                    <p className="text-xs text-muted-foreground capitalize">{conversation.type}</p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label="Chat security" onClick={() => setSecurityOpen(true)}>
                    <Shield className="h-5 w-5" />
                  </Button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
                  {conversation.minorInvolved && (
                    <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                      {MESSAGING_SECURITY_COPY.minorBanner}
                    </div>
                  )}
                  {conversation.type === 'announcement' && (
                    <div className="mb-3 rounded-xl bg-accent px-3 py-2.5 text-xs font-bold text-accent-foreground">
                      {MESSAGING_SECURITY_COPY.announcement}
                    </div>
                  )}
                  {conversation.type === 'request' && conversation.status === 'pending' && conversation.requesterId === user?.uid && (
                    <div className="mb-3 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                      {MESSAGING_SECURITY_COPY.requestSender}
                    </div>
                  )}
                  {requestRecipient && (
                    <div className="mb-3 rounded-xl border border-border bg-card p-3">
                      <p className="text-sm font-bold">{MESSAGING_SECURITY_COPY.requestRecipient}</p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button variant="outline" className="min-h-11" onClick={() => void handleRequestAction('decline')}>Decline</Button>
                        <Button className="min-h-11" onClick={() => void handleRequestAction('accept')}>Accept</Button>
                      </div>
                      <Button variant="destructive" className="mt-2 min-h-11 w-full" onClick={() => void handleRequestAction('block')}>Block and report</Button>
                    </div>
                  )}
                  {requestError && <p role="alert" className="mb-2 text-xs font-semibold text-destructive">{requestError}</p>}
                  {visibleMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`mb-2 max-w-[82%] rounded-2xl border px-3 py-2 text-sm ${
                        message.senderId === user?.uid
                          ? 'ml-auto border-transparent bg-primary text-primary-foreground'
                          : 'border-border bg-card'
                      } ${message.deleted ? 'italic text-muted-foreground' : ''}`}
                    >
                      {message.deleted ? 'This message was deleted.' : message.text}
                      {message.failed && (
                        <span className="mt-1 block text-xs text-destructive">Not sent. Tap Retry below.</span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="shrink-0 border-t border-border p-3">
                  {sendError && <p role="alert" className="mb-2 text-xs font-semibold text-destructive">{sendError}</p>}
                  {requestSender ? (
                    <p className="text-sm text-muted-foreground">{MESSAGING_SECURITY_COPY.requestSender}</p>
                  ) : conversation.type === 'announcement' ? (
                    <p className="text-sm text-muted-foreground">{MESSAGING_SECURITY_COPY.announcement}</p>
                  ) : requestRecipient || conversation.status !== 'active' ? (
                    <p className="text-sm text-muted-foreground">This conversation is not active.</p>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => { if (event.key === 'Enter') void sendMessage(); }}
                        maxLength={2000}
                        placeholder="Message"
                        aria-label="Message"
                        className="min-w-0"
                      />
                      <Button size="icon" className="h-10 w-10 shrink-0" aria-label="Send message" onClick={() => void sendMessage()}>
                        {pendingMessage?.failed ? 'Retry' : <Send className="h-4 w-4" />}
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <Sheet open={securityOpen} onOpenChange={setSecurityOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl px-4 pb-8">
          <SheetHeader>
            <SheetTitle>Chat security</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border p-4">
              <p className="font-extrabold">{MESSAGING_SECURITY_COPY.transitAndAtRest}</p>
              <p className="mt-1 text-sm text-muted-foreground">Messages travel over secure connections and are stored encrypted.</p>
            </div>
            <div className="rounded-xl border p-4">
              <p className="font-extrabold">{MESSAGING_SECURITY_COPY.noEndToEndEncryption}</p>
            </div>
            {conversation?.minorInvolved && (
              <div className="rounded-xl border p-4">
                <p className="font-extrabold">Under-18 safeguarding</p>
                <p className="mt-1 text-sm text-muted-foreground">{MESSAGING_SECURITY_COPY.minorSupervision}</p>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={newOpen} onOpenChange={setNewOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl px-4 pb-8">
          <SheetHeader>
            <SheetTitle>New message</SheetTitle>
          </SheetHeader>
          {selectedContact ? (
            <div className="mt-4 space-y-3">
              <p className="font-bold">{selectedContact.name}</p>
              <p className="text-sm text-muted-foreground">
                {selectedContact.mode === 'request' ? 'Send a message request. You can send one introduction of up to 500 characters.' : 'Start a direct conversation.'}
              </p>
              {selectedContact.mode === 'request' && (
                <div>
                  <textarea
                    value={requestDraft}
                    onChange={(event) => setRequestDraft(event.target.value.slice(0, 500))}
                    maxLength={500}
                    className="min-h-28 w-full rounded-md border border-input bg-background p-3 text-sm"
                    placeholder="Write an introduction"
                    aria-label="Introduction message"
                  />
                  <p className="text-right text-xs text-muted-foreground">{requestDraft.length}/500</p>
                </div>
              )}
              {requestError && <p role="alert" className="text-sm text-destructive">{requestError}</p>}
              <div className="flex gap-2">
                <Button variant="outline" className="min-h-11 flex-1" onClick={() => setSelectedContact(null)}>Back</Button>
                <Button className="min-h-11 flex-1" disabled={isCreatingConversation} onClick={() => void startConversation()}>
                  {isCreatingConversation ? 'Starting…' : selectedContact.mode === 'request' ? 'Send request' : 'Start chat'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-4 max-h-[60vh] overflow-y-auto">
              {contactError && <p role="alert" className="mb-3 text-sm text-destructive">{contactError}</p>}
              {isLoadingContacts ? (
                <p className="py-4 text-sm text-muted-foreground">Loading people…</p>
              ) : (
                <>
                  <h3 className="mb-2 text-sm font-bold">You can message</h3>
                  {contacts.filter((contact) => contact.allowed).map((contact) => (
                    <button
                      type="button"
                      key={contact.uid}
                      className="flex min-h-14 w-full items-center gap-3 border-b border-border px-2 text-left"
                      onClick={() => setSelectedContact(contact)}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{contact.name}</span>
                        <span className="block text-xs text-muted-foreground capitalize">{contact.mode === 'request' ? 'Message request' : contact.role}</span>
                      </span>
                      <Plus className="h-4 w-4" />
                    </button>
                  ))}
                  {contacts.filter((contact) => !contact.allowed).length > 0 && (
                    <>
                      <h3 className="mb-2 mt-4 text-sm font-bold">You can’t message</h3>
                      {contacts.filter((contact) => !contact.allowed).map((contact) => (
                        <div key={contact.uid} className="border-b border-border px-2 py-3 opacity-70">
                          <p className="text-sm font-bold">{contact.name}</p>
                          <p className="text-xs text-muted-foreground">{contact.reason}</p>
                        </div>
                      ))}
                    </>
                  )}
                  {!contacts.length && <p className="py-3 text-sm text-muted-foreground">No contacts available.</p>}
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={announcementOpen} onOpenChange={setAnnouncementOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl px-4 pb-8">
          <SheetHeader>
            <SheetTitle>Broadcast club announcement</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">All active club members can read this announcement. Recipients cannot reply.</p>
            <textarea
              value={announcementDraft}
              onChange={(event) => setAnnouncementDraft(event.target.value.slice(0, 2000))}
              maxLength={2000}
              className="min-h-32 w-full rounded-md border border-input bg-background p-3 text-sm"
              placeholder="Write an announcement"
              aria-label="Announcement message"
            />
            <p className="text-right text-xs text-muted-foreground">{announcementDraft.length}/2000</p>
            {announcementError && <p role="alert" className="text-sm text-destructive">{announcementError}</p>}
            <Button className="min-h-11 w-full gap-2" disabled={isSendingAnnouncement || !announcementDraft.trim()} onClick={() => void sendAnnouncement()}>
              <Send className="h-4 w-4" /> {isSendingAnnouncement ? 'Broadcasting…' : 'Broadcast to club'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </main>
  );
}
