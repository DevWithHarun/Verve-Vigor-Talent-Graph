'use client';

import { Suspense, useState, useCallback, useEffect, useMemo } from 'react';
import { useSearchParams, useRouter } from '@/shared/utils/navigation';
import { BroadcastDialog, MessagesHub } from '@/features/messaging';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Loader2, Megaphone, MessageSquare, Plus, Users } from 'lucide-react';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import { collection, query, where, doc, getDoc, setDoc, runTransaction } from 'firebase/firestore';
import { useToast } from '@/shared/hooks/use-toast';
import type { ClubMember } from '@/shared/types';

type MessagesView = 'all' | 'group' | 'direct';

interface SquadTeamPlayer {
  uid: string;
  team?: string;
  fullName?: string;
  status?: string;
}

interface ClubTeam {
  id: string;
  name: string;
}

function TeamChatView({
  clubId,
  clubName,
  canManageTeams,
}: {
  clubId: string;
  clubName: string;
  canManageTeams: boolean;
}) {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [selectedTeam, setSelectedTeam] = useState('');
  const [conversationId, setConversationId] = useState<string>();
  const [creatingTeam, setCreatingTeam] = useState('');
  const [chatError, setChatError] = useState('');
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [teamError, setTeamError] = useState('');
  const [savingTeam, setSavingTeam] = useState(false);

  const membersQuery = useMemoFirebase(
    () => firestore
      ? query(collection(firestore, 'club_members'), where('clubId', '==', clubId))
      : null,
    [firestore, clubId]
  );
  const squadQuery = useMemoFirebase(
    () => firestore ? collection(firestore, 'clubs', clubId, 'squad') : null,
    [firestore, clubId]
  );
  const teamsQuery = useMemoFirebase(
    () => firestore ? collection(firestore, 'clubs', clubId, 'teams') : null,
    [firestore, clubId]
  );
  const { data: memberData } = useCollection<ClubMember>(membersQuery);
  const { data: squadData } = useCollection<SquadTeamPlayer>(squadQuery);
  const { data: savedTeams } = useCollection<ClubTeam>(teamsQuery);
  const rawMembers = memberData ?? [];
  const squad = squadData ?? [];
  const members = useMemo(() => rawMembers.filter(member => member.status === 'active'), [rawMembers]);
  const teams = useMemo(() => {
    const namesByKey = new Map<string, string>();
    const addTeam = (value?: string) => {
      const name = value?.trim().replace(/\s+/g, ' ');
      if (name && !namesByKey.has(name.toLocaleLowerCase())) {
        namesByKey.set(name.toLocaleLowerCase(), name);
      }
    };
    savedTeams?.forEach(team => addTeam(team.name));
    members.forEach(member => addTeam(member.team));
    squad.forEach(player => addTeam(player.team));
    return Array.from(namesByKey.values()).sort((a, b) => a.localeCompare(b));
  }, [savedTeams, members, squad]);

  useEffect(() => {
    if (!teams.includes(selectedTeam)) {
      const nextTeam = teams[0] || '';
      if (selectedTeam !== nextTeam) {
        setSelectedTeam(nextTeam);
      }
      if (conversationId) {
        setConversationId(undefined);
      }
    }
  }, [teams, selectedTeam, conversationId]);

  const openTeamChat = async (teamName: string) => {
    if (!firestore || !user?.uid) return;
    setCreatingTeam(teamName);
    setChatError('');
    try {
      const teamPlayerIds = new Set(squad
        .filter(player => player.team?.trim() === teamName && (!player.status || player.status === 'active'))
        .map(player => player.uid));
      members.forEach(member => {
        if (member.team?.trim() === teamName || member.role === 'admin') teamPlayerIds.add(member.userId);
      });
      teamPlayerIds.add(user.uid);

      const participantInfo: Record<string, { name: string; role: string; photoUrl?: string }> = {};
      const participantRoles: Record<string, string> = {};
      members.filter(member => teamPlayerIds.has(member.userId)).forEach(member => {
        participantInfo[member.userId] = {
          name: member.displayName || 'Club member',
          role: member.role,
          ...(member.photoUrl ? { photoUrl: member.photoUrl } : {}),
        };
        participantRoles[member.userId] = member.role;
      });
      squad
        .filter(player => teamPlayerIds.has(player.uid) && !participantInfo[player.uid])
        .forEach(player => {
          participantInfo[player.uid] = { name: player.fullName || 'Player', role: 'athlete' };
          participantRoles[player.uid] = 'athlete';
        });
      participantInfo[user.uid] = {
        name: user.displayName || user.email || 'Club admin',
        role: 'club',
        ...(user.photoURL ? { photoUrl: user.photoURL } : {}),
      };
      participantRoles[user.uid] = 'club';

      const id = `club_${clubId}_team_${encodeURIComponent(teamName)}`;
      const conversationRef = doc(firestore, 'conversations', id);
      const existing = await getDoc(conversationRef);
      const conversationData = {
        type: 'group',
        name: `${clubName} · ${teamName}`,
        teamName,
        clubId,
        participants: Array.from(teamPlayerIds),
        participantInfo,
        participantRoles,
        updatedAt: new Date().toISOString(),
      };

      if (existing.exists()) {
        if (!existing.data().participants?.includes(user.uid)) {
          throw new Error('You are not a participant in this team conversation.');
        }
        await setDoc(conversationRef, conversationData, { merge: true });
      } else {
        await setDoc(conversationRef, {
          ...conversationData,
          lastMessage: null,
          lastMessageAt: null,
          lastSenderId: null,
          lastReadAt: {},
          createdAt: new Date().toISOString(),
        });
      }

      setSelectedTeam(teamName);
      setConversationId(id);
    } catch (error) {
      setChatError(error instanceof Error ? error.message : 'Could not open this team conversation.');
    } finally {
      setCreatingTeam('');
    }
  };

  const handleAddTeam = async () => {
    const name = newTeamName.trim().replace(/\s+/g, ' ');
    if (!name) {
      setTeamError('Enter a team name.');
      return;
    }
    if (!firestore || !user?.uid) {
      setTeamError('You must be signed in to add a team.');
      return;
    }
    if (teams.some(team => team.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setTeamError('A team with this name already exists.');
      return;
    }

    setSavingTeam(true);
    setTeamError('');
    try {
      const teamId = encodeURIComponent(name.toLocaleLowerCase());
      const teamRef = doc(firestore, 'clubs', clubId, 'teams', teamId);
      await runTransaction(firestore, async transaction => {
        const existing = await transaction.get(teamRef);
        if (existing.exists()) {
          throw new Error('A team with this name already exists.');
        }
        transaction.set(teamRef, {
          name,
          createdBy: user.uid,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      });

      setTeamDialogOpen(false);
      setNewTeamName('');
      toast({ title: 'Team added', description: `${name} is ready for its team chat.` });
      await openTeamChat(name);
    } catch (error) {
      setTeamError(error instanceof Error ? error.message : 'Could not add this team.');
    } finally {
      setSavingTeam(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" aria-label="Club teams">
        {teams.map(team => (
          <button
            type="button"
            key={team}
            onClick={() => openTeamChat(team)}
            disabled={Boolean(creatingTeam)}
            aria-pressed={selectedTeam === team && Boolean(conversationId)}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B38F] ${
              selectedTeam === team && conversationId
                ? 'border-[#00B38F] bg-[#E6F7F3] text-[#08806B]'
                : 'border-[#E3EAEF] bg-white text-[#5B6B7A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C25] dark:text-slate-300'
            }`}
          >
            <Users className="h-4 w-4" />
            {team}
            {creatingTeam === team && <span className="sr-only">Opening</span>}
          </button>
        ))}
        {canManageTeams && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setTeamError('');
              setTeamDialogOpen(true);
            }}
            disabled={Boolean(creatingTeam) || savingTeam}
            className="min-h-10 gap-2 rounded-xl border-[#E3EAEF] px-3 text-xs font-bold text-[#08806B] dark:border-slate-700"
          >
            <Plus className="h-4 w-4" />
            Add team
          </Button>
        )}
      </div>
      {!teams.length && (
        <div className="rounded-2xl border border-dashed border-[#E3EAEF] bg-white p-8 text-center dark:border-slate-700 dark:bg-[#111C25]">
          <Users className="mx-auto h-8 w-8 text-[#08806B]" />
          <p className="mt-3 text-sm font-bold text-[#0B1B2B] dark:text-slate-100">No teams have been set up yet</p>
          <p className="mt-1 text-xs text-[#5B6B7A] dark:text-slate-400">
            {canManageTeams ? 'Add a team to start its group chat.' : 'Teams will appear here once they are set up by the club.'}
          </p>
        </div>
      )}
      {chatError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{chatError}</p>}
      {conversationId ? (
        <div className="overflow-hidden rounded-2xl border border-[#E3EAEF] bg-white dark:border-slate-800 dark:bg-[#111C25]">
          <div className="flex items-center gap-2 border-b border-[#E3EAEF] px-4 py-3 dark:border-slate-800">
            <MessageSquare className="h-4 w-4 text-[#08806B]" />
            <h3 className="text-sm font-extrabold text-[#0B1B2B] dark:text-slate-100">{selectedTeam} chat</h3>
          </div>
          <div style={{ height: 'min(60dvh, 620px)', minHeight: '360px' }}>
            <MessagesHub key={conversationId} defaultConversationId={conversationId} conversationType="group" />
          </div>
        </div>
      ) : teams.length > 0 ? (
        <div className="rounded-2xl border border-[#E3EAEF] bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111C25]">
          <MessageSquare className="mx-auto h-7 w-7 text-[#08806B]" />
          <p className="mt-2 text-sm font-bold text-[#0B1B2B] dark:text-slate-100">Select a team to open its chat</p>
        </div>
      ) : null}
      <Dialog open={teamDialogOpen} onOpenChange={open => {
        setTeamDialogOpen(open);
        if (!open) setTeamError('');
      }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Add team</DialogTitle>
            <DialogDescription>Create a club team and its dedicated group chat.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="club-team-name" className="text-xs font-bold text-[#5B6B7A]">Team name</label>
            <Input
              id="club-team-name"
              value={newTeamName}
              onChange={event => {
                setNewTeamName(event.target.value);
                setTeamError('');
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' && !savingTeam) {
                  event.preventDefault();
                  void handleAddTeam();
                }
              }}
              maxLength={60}
              placeholder="e.g. U-17"
              autoFocus
            />
            {teamError && <p role="alert" className="text-xs font-semibold text-red-600">{teamError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTeamDialogOpen(false)} disabled={savingTeam}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleAddTeam()}
              disabled={!newTeamName.trim() || savingTeam}
              className="gap-2 bg-[#00B38F] font-bold text-[#032B23] hover:bg-[#00A17F]"
            >
              {savingTeam && <Loader2 className="h-4 w-4 animate-spin" />}
              Add team
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MessagesContent({ mode, embedded }: { mode: MessagesView; embedded: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useUser();
  const firestore = useFirestore();

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [convId, setConvId] = useState<string | undefined>(params.get('conv') || undefined);
  const [initialised, setInitialised] = useState(false);

  const memberQuery = useMemoFirebase(() => (
    firestore && user
      ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid))
      : null
  ), [firestore, user]);
  const { data: memberships, isLoading: membershipsLoading } = useCollection<ClubMember>(memberQuery);
  const activeMembership = memberships?.find(membership => membership.status === 'active');
  const clubId = activeMembership?.clubId;
  const clubName = activeMembership?.clubName;
  const canManageTeams = activeMembership?.role === 'admin' || user?.uid === clubId;

  useEffect(() => {
    if (initialised || !firestore || !user || !clubId) return;
    setInitialised(true);

    if (mode === 'group' || mode === 'direct' || params.get('conv')) return;

    const groupConvId = `club_${clubId}`;

    (async () => {
      try {
        const convRef = doc(firestore, 'conversations', groupConvId);
        const snap = await getDoc(convRef);
        if (!snap.exists()) {
          await setDoc(convRef, {
            type: 'group',
            clubId,
            clubName: clubName || '',
            participants: [user.uid],
            participantInfo: {
              [user.uid]: {
                name: user.displayName || user.email || 'Club Admin',
                role: 'club',
                photoUrl: user.photoURL || null,
              },
            },
            participantRoles: { [user.uid]: 'club' },
            lastMessage: null,
            lastMessageAt: null,
            lastSenderId: null,
            lastReadAt: {},
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
        setConvId(groupConvId);
        if (!embedded) router.replace(`/club-dashboard/messages?conv=${groupConvId}`);
      } catch (err) {
        console.error('[MessagesPage] failed to init group conv:', err);
      }
    })();
  }, [initialised, firestore, user, clubId, clubName, params, router, mode, embedded]);

  const handleSent = useCallback((id: string) => {
    setConvId(id);
    if (!embedded) router.replace(`/club-dashboard/messages?conv=${id}`);
  }, [embedded, router]);

  if (mode === 'group') {
    return membershipsLoading
      ? <div className="flex min-h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-[#08806B]" /></div>
      : clubId
      ? <TeamChatView clubId={clubId} clubName={clubName || 'Your club'} canManageTeams={canManageTeams} />
      : <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No active club membership was found.</p>;
  }

  return (
    <>
      {!embedded && (
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-tight uppercase">Messages</h1>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Club group chat &amp; direct messages
            </p>
          </div>
          <Button
            onClick={() => setBroadcastOpen(true)}
            className="bg-[#00C853] hover:bg-[#00C853]/90 text-black font-black text-xs uppercase gap-2 h-10"
          >
            <Megaphone className="h-4 w-4" />
            Broadcast
          </Button>
        </div>
      )}

      <div style={{ height: `calc(100dvh - ${embedded ? 300 : 220}px)`, minHeight: embedded ? '360px' : '500px' }}>
        <MessagesHub
          defaultConversationId={mode === 'direct' ? undefined : convId}
          conversationType={mode === 'direct' ? 'direct' : undefined}
        />
      </div>

      {!embedded && (
        <BroadcastDialog
          open={broadcastOpen}
          onClose={() => setBroadcastOpen(false)}
          onSent={handleSent}
        />
      )}
    </>
  );
}

export default function ClubMessagesPage({
  mode = 'all',
  embedded = false,
}: {
  mode?: MessagesView;
  embedded?: boolean;
} = {}) {
  return (
    <div className="pb-6">
      <Suspense fallback={null}>
        <MessagesContent mode={mode} embedded={embedded} />
      </Suspense>
    </div>
  );
}
