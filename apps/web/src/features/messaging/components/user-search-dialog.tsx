'use client';

import { useState, useCallback, useEffect } from 'react';
import { useFirestore } from '@/integrations/firebase';
import { collection, query, where, getDocs, setDoc, doc, limit, getDoc } from 'firebase/firestore';
import type { ScoutProfile, AthleteProfile, ClubProfile } from '@/shared/types';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { Loader2, Search, MessageSquare, CheckCircle2 } from 'lucide-react';
import { useRouter } from '@/shared/utils/navigation';

interface SearchResult {
  uid: string;
  name: string;
  username?: string;
  role: string;
  photoUrl?: string;
  isVerified?: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: string;
  currentUserPhoto?: string;
  /** If provided, called with the conversationId instead of navigating to /chat/{id} */
  onConversationCreated?: (conversationId: string) => void;
}

function getInitials(name: string) {
  const parts = (name || '').trim().split(' ');
  return parts.length > 1
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : (name || '?').substring(0, 2).toUpperCase();
}

export function UserSearchDialog({
  open,
  onClose,
  currentUserId,
  currentUserName,
  currentUserRole,
  currentUserPhoto,
  onConversationCreated,
}: Props) {
  const firestore = useFirestore();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [connectedUsers, setConnectedUsers] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingConnected, setIsLoadingConnected] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [startingChat, setStartingChat] = useState<string | null>(null);

  // Fetch connected / directory users when dialog opens
  useEffect(() => {
    if (!open || !firestore || !currentUserId) return;
    (async () => {
      setIsLoadingConnected(true);
      try {
        const [scoutsSnap, athletesSnap, clubsSnap] = await Promise.all([
          getDocs(query(collection(firestore, 'scouts'), limit(15))),
          getDocs(query(collection(firestore, 'athletes'), limit(15))),
          getDocs(query(collection(firestore, 'clubs'), limit(10))),
        ]);

        const seen = new Set<string>();
        const list: SearchResult[] = [];

        for (const d of scoutsSnap.docs) {
          if (seen.has(d.id) || d.id === currentUserId) continue;
          seen.add(d.id);
          const p = d.data() as ScoutProfile;
          list.push({ uid: d.id, name: p.name || 'Scout', username: p.username, role: 'scout', photoUrl: p.photoUrl, isVerified: p.isVerified });
        }
        for (const d of athletesSnap.docs) {
          if (seen.has(d.id) || d.id === currentUserId) continue;
          seen.add(d.id);
          const p = d.data() as AthleteProfile;
          list.push({ uid: d.id, name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Athlete', role: 'athlete', photoUrl: p.photoUrl, isVerified: p.isVerified });
        }
        for (const d of clubsSnap.docs) {
          if (seen.has(d.id) || d.id === currentUserId) continue;
          seen.add(d.id);
          const p = d.data() as ClubProfile;
          list.push({ uid: d.id, name: p.clubName || 'Club', role: 'club', photoUrl: p.logoUrl });
        }

        setConnectedUsers(list);
      } catch (e) {
        console.error('[LoadConnectedUsers]', e);
      } finally {
        setIsLoadingConnected(false);
      }
    })();
  }, [open, firestore, currentUserId]);

  const handleSearch = useCallback(async () => {
    if (!firestore || !searchTerm.trim()) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      const term = searchTerm.trim();
      const termLower = term.toLowerCase();
      const endLower = termLower + '\uf8ff';
      const endTerm = term + '\uf8ff';

      const [scoutsByUsername, scoutsByName, athletesByFirst, athletesByLast, clubsByName] = await Promise.all([
        getDocs(query(collection(firestore, 'scouts'), where('username', '>=', termLower), where('username', '<=', endLower), limit(8))),
        getDocs(query(collection(firestore, 'scouts'), where('name', '>=', term), where('name', '<=', endTerm), limit(8))),
        getDocs(query(collection(firestore, 'athletes'), where('firstName', '>=', term), where('firstName', '<=', endTerm), limit(8))),
        getDocs(query(collection(firestore, 'athletes'), where('lastName', '>=', term), where('lastName', '<=', endTerm), limit(8))),
        getDocs(query(collection(firestore, 'clubs'), where('clubName', '>=', term), where('clubName', '<=', endTerm), limit(6))),
      ]);

      const seen = new Set<string>();
      const merged: SearchResult[] = [];

      for (const d of [...scoutsByUsername.docs, ...scoutsByName.docs]) {
        if (seen.has(d.id) || d.id === currentUserId) continue;
        seen.add(d.id);
        const p = d.data() as ScoutProfile;
        merged.push({ uid: d.id, name: p.name, username: p.username, role: 'scout', photoUrl: p.photoUrl, isVerified: p.isVerified });
      }
      for (const d of [...athletesByFirst.docs, ...athletesByLast.docs]) {
        if (seen.has(d.id) || d.id === currentUserId) continue;
        seen.add(d.id);
        const p = d.data() as AthleteProfile;
        merged.push({ uid: d.id, name: `${p.firstName} ${p.lastName}`, role: 'athlete', photoUrl: p.photoUrl, isVerified: p.isVerified });
      }
      for (const d of clubsByName.docs) {
        if (seen.has(d.id) || d.id === currentUserId) continue;
        seen.add(d.id);
        const p = d.data() as ClubProfile;
        merged.push({ uid: d.id, name: p.clubName, role: 'club', photoUrl: p.logoUrl });
      }

      setResults(merged);
    } catch (e) {
      console.error('[UserSearch]', e);
    } finally {
      setIsSearching(false);
    }
  }, [firestore, searchTerm, currentUserId]);

  const handleStartChat = async (other: SearchResult) => {
    if (!firestore) return;
    setStartingChat(other.uid);
    try {
      const conversationId = [currentUserId, other.uid].sort().join('_dm_');
      const convRef = doc(firestore, 'conversations', conversationId);
      const existing = await getDoc(convRef);

      if (!existing.exists()) {
        await setDoc(convRef, {
          type: 'direct',
          participants: [currentUserId, other.uid],
          participantInfo: {
            [currentUserId]: { name: currentUserName, role: currentUserRole, photoUrl: currentUserPhoto || null },
            [other.uid]: { name: other.name, role: other.role, photoUrl: other.photoUrl || null },
          },
          participantRoles: {
            [currentUserId]: currentUserRole,
            [other.uid]: other.role,
          },
          lastMessage: null,
          lastMessageAt: null,
          lastSenderId: null,
          lastReadAt: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      onClose();
      if (onConversationCreated) {
        onConversationCreated(conversationId);
      } else {
        router.push(`/messages/${conversationId}`);
      }
    } catch (e) {
      console.error('[StartChat]', e);
    } finally {
      setStartingChat(null);
    }
  };

  const handleClose = () => {
    setSearchTerm('');
    setResults([]);
    setHasSearched(false);
    onClose();
  };

  const roleBadgeColor: Record<string, string> = {
    scout: 'bg-blue-500/10 text-blue-600 border-none',
    athlete: 'bg-green-500/10 text-green-600 border-none',
    club: 'bg-purple-500/10 text-purple-600 border-none',
    coach: 'bg-orange-500/10 text-orange-600 border-none',
  };

  const displayedList = searchTerm.trim() ? results : connectedUsers;

  return (
    <Dialog open={open} onOpenChange={v => !v && handleClose()}>
      <DialogContent className="max-w-md bg-slate-900 border-slate-800 text-slate-100 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="font-bold tracking-tight flex items-center gap-2 text-white">
            <MessageSquare className="w-4 h-4 text-[#00C853]" />
            New Conversation
          </DialogTitle>
          <DialogDescription className="text-slate-400 text-xs">
            Search athletes, scouts, coaches, and clubs to message directly.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Search by name or username…"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              className="flex-1 bg-slate-800/80 border-slate-700/80 text-white placeholder:text-slate-400 focus-visible:ring-1 focus-visible:ring-[#00C853] text-sm"
              autoFocus
            />
            <Button
              onClick={handleSearch}
              disabled={isSearching || !searchTerm.trim()}
              size="icon"
              className="shrink-0 bg-[#00C853] hover:bg-[#00C853]/90 text-black font-bold"
            >
              {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              {searchTerm.trim() ? 'Search Results' : 'Recommended & Directory'}
            </p>

            {isLoadingConnectionOrSearch(isSearching || isLoadingConnected) && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-[#00C853]" />
              </div>
            )}

            {!isSearching && !isLoadingConnected && displayedList.length > 0 && (
              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {displayedList.map(r => (
                  <div
                    key={r.uid}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-800/80 transition-colors gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar className="h-9 w-9 shrink-0 ring-1 ring-slate-700">
                        <AvatarImage src={r.photoUrl} />
                        <AvatarFallback className="text-xs font-bold bg-slate-700 text-slate-200">
                          {getInitials(r.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-xs text-white truncate">{r.name}</p>
                          {r.isVerified && <CheckCircle2 className="w-3.5 h-3.5 text-[#00C853] shrink-0" />}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {r.username && <p className="text-[11px] text-slate-400 truncate">@{r.username}</p>}
                          <Badge className={`text-[9px] h-3.5 px-1 font-bold uppercase shrink-0 ${roleBadgeColor[r.role] || ''}`}>
                            {r.role}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleStartChat(r)}
                      disabled={startingChat === r.uid}
                      className="h-7 px-3 shrink-0 font-bold text-xs bg-[#00C853] hover:bg-[#00C853]/90 text-black"
                    >
                      {startingChat === r.uid
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : 'Chat'
                      }
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {!isLoadingConnected && !isSearching && displayedList.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400">
                {searchTerm.trim() ? `No users found matching "${searchTerm}".` : 'No connected users found.'}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function isLoadingConnectionOrSearch(val: boolean) {
  return val;
}
