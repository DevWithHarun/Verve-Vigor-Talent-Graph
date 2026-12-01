'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'wouter';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/integrations/firebase';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import type { UserAccount } from '@/shared/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'wouter';
import { rememberPendingSquadInvitePath, clearPendingSquadInvitePath } from '@/features/club';

interface SquadInvite {
  id: string;
  playerName: string;
  position: string;
  age: number;
  teamName: string;
  clubId: string;
  clubName: string;
  coachName: string;
  ghostPlayerId?: string;
  status: 'pending' | 'accepted' | 'declined';
  acceptedBy?: string;
}

export default function JoinSquadInvitePage() {
  const { inviteId } = useParams<{ inviteId: string }>();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const path = `/join/squad/${inviteId || ''}`;
  const accountRef = useMemoFirebase(
    () => firestore && user?.uid ? doc(firestore, 'users', user.uid) : null,
    [firestore, user?.uid]
  );
  const { data: account, isLoading: accountLoading } = useDoc<UserAccount>(accountRef);
  const [invite, setInvite] = useState<SquadInvite | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!firestore || !inviteId || !user) {
      setLoadingInvite(false);
      return;
    }

    let active = true;
    setLoadingInvite(true);
    getDoc(doc(firestore, 'squad_invites', inviteId))
      .then(snapshot => {
        if (!active) return;
        if (!snapshot.exists()) {
          setInviteError('This squad invitation is invalid or has expired.');
          return;
        }
        setInvite({ id: snapshot.id, ...snapshot.data() } as SquadInvite);
      })
      .catch(error => {
        if (active) setInviteError(error instanceof Error ? error.message : 'Could not load this invitation.');
      })
      .finally(() => {
        if (active) setLoadingInvite(false);
      });

    return () => { active = false; };
  }, [firestore, inviteId, user]);

  const handleAccept = async () => {
    if (!firestore || !user || !invite || account?.role !== 'athlete' || !account.profileCompleted) return;
    setAccepting(true);
    try {
      const athleteRef = doc(firestore, 'athletes', user.uid);
      const fullName = [account.firstName, account.lastName].filter(Boolean).join(' ').trim()
        || user.displayName
        || invite.playerName;
      const now = new Date().toISOString();
      await runTransaction(firestore, async transaction => {
        const inviteRef = doc(firestore, 'squad_invites', invite.id);
        const inviteSnapshot = await transaction.get(inviteRef);
        if (!inviteSnapshot.exists()) throw new Error('This squad invitation is invalid or has expired.');
        const currentInvite = inviteSnapshot.data() as SquadInvite;
        if (currentInvite.status === 'accepted') {
          if (currentInvite.acceptedBy === user.uid) return true;
          throw new Error('This invitation has already been accepted by another account.');
        }
        if (currentInvite.status !== 'pending') {
          throw new Error('This squad invitation is no longer active.');
        }

        const clubRef = doc(firestore, 'clubs', currentInvite.clubId);
        const ghostRef = currentInvite.ghostPlayerId
          ? doc(firestore, 'ghost_players', currentInvite.ghostPlayerId)
          : null;
        const athleteSnapshot = await transaction.get(athleteRef);
        const clubSnapshot = await transaction.get(clubRef);
        const ghostSnapshot = ghostRef ? await transaction.get(ghostRef) : null;
        if (!athleteSnapshot.exists()) {
          throw new Error('Complete your athlete profile before accepting this squad invite.');
        }
        if (ghostRef && !ghostSnapshot?.exists()) {
          throw new Error('The invited player record is no longer available.');
        }

        const clubName = (clubSnapshot.data()?.clubName as string | undefined) || currentInvite.clubName;
        transaction.update(inviteRef, {
          status: 'accepted',
          acceptedBy: user.uid,
          acceptedAt: now,
        });
        transaction.set(doc(firestore, 'club_members', `${user.uid}_${currentInvite.clubId}`), {
          userId: user.uid,
          clubId: currentInvite.clubId,
          clubName,
          displayName: fullName,
          role: 'athlete',
          status: 'active',
          team: currentInvite.teamName,
          joinedAt: now,
          invitedBy: currentInvite.coachName,
        }, { merge: true });
        transaction.set(doc(firestore, 'clubs', currentInvite.clubId, 'squad', user.uid), {
          uid: user.uid,
          fullName,
          position: currentInvite.position,
          team: currentInvite.teamName,
          status: 'active',
          joinedAt: now,
          invitedByCoach: currentInvite.coachName,
        }, { merge: true });
        transaction.update(athleteRef, {
          affiliatedClubId: currentInvite.clubId,
          clubName,
          clubStatus: 'active',
          team: currentInvite.teamName,
          updatedAt: now,
        });
        if (ghostRef) {
          transaction.update(ghostRef, {
            claimed: true,
            claimedBy: user.uid,
            claimedAt: now,
          });
        }
        return false;
      });

      clearPendingSquadInvitePath();
      setInvite({ ...invite, status: 'accepted', acceptedBy: user.uid });
      setAccepted(true);
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : 'Could not accept this squad invitation.');
    } finally {
      setAccepting(false);
    }
  };

  const signInHref = `/login?redirect=${encodeURIComponent(path)}`;
  const signUpHref = `/signup?redirect=${encodeURIComponent(path)}`;
  const canAccept = Boolean(user && account?.role === 'athlete' && account.profileCompleted);
  const inviteAlreadyAccepted = invite?.status === 'accepted' && invite.acceptedBy === user?.uid;

  if (isUserLoading || (user && accountLoading)) {
    return <main className="flex min-h-screen items-center justify-center bg-[#F3F6F8]"><Loader2 className="h-7 w-7 animate-spin text-[#08806B]" /></main>;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F3F6F8] px-4 py-10 text-[#0B1B2B]">
      <Card className="w-full max-w-md overflow-hidden rounded-2xl border-[#E3EAEF] shadow-lg">
        <div className="bg-gradient-to-br from-[#0B2A3A] to-[#0E4A50] px-6 py-6 text-center text-white">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-white/10">
            <Users className="h-5 w-5 text-[#9FD8CC]" />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#9FD8CC]">Squad invitation</p>
          <h1 className="mt-1 text-xl font-extrabold">{invite?.clubName || 'Join a club squad'}</h1>
        </div>

        <CardHeader className="pb-2">
          <CardTitle className="text-base font-extrabold">
            {invite ? `Join ${invite.teamName}` : 'Accept your invitation'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pb-6">
          {!user ? (
            <>
              <p className="text-sm leading-6 text-[#5B6B7A]">Sign in or create an athlete profile to claim this invitation and join the squad.</p>
              <Button asChild className="w-full bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#18c5a1]" onClick={() => rememberPendingSquadInvitePath(path)}>
                <Link href={signUpHref}>Create athlete profile</Link>
              </Button>
              <Button asChild variant="outline" className="w-full" onClick={() => rememberPendingSquadInvitePath(path)}>
                <Link href={signInHref}>I already have an account</Link>
              </Button>
            </>
          ) : loadingInvite ? (
            <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-[#08806B]" /></div>
          ) : inviteError ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{inviteError}</p>
          ) : invite ? (
            <>
              <div className="divide-y divide-[#E3EAEF] rounded-xl border border-[#E3EAEF] px-4">
                <div className="flex justify-between gap-3 py-3 text-sm"><span className="text-[#5B6B7A]">Player</span><strong>{invite.playerName}</strong></div>
                <div className="flex justify-between gap-3 py-3 text-sm"><span className="text-[#5B6B7A]">Position</span><strong>{invite.position}</strong></div>
                <div className="flex justify-between gap-3 py-3 text-sm"><span className="text-[#5B6B7A]">Invited by</span><strong>{invite.coachName}</strong></div>
              </div>
              <p className="text-xs leading-5 text-[#5B6B7A]">Your profile and squad information are shared with the club only after you accept.</p>

              {accepted || inviteAlreadyAccepted ? (
                <div className="flex items-center gap-2 rounded-xl bg-[#E6F7F3] p-3 text-sm font-bold text-[#08806B]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  You joined {invite.clubName}&apos;s {invite.teamName}.
                </div>
              ) : account?.role !== 'athlete' ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">This invitation is for an athlete account. Sign in with an athlete profile to accept it.</p>
              ) : !account.profileCompleted ? (
                <>
                  <p className="text-sm text-[#5B6B7A]">Finish creating your athlete profile, then return here to accept the invite.</p>
                  <Button asChild className="w-full bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#18c5a1]" onClick={() => rememberPendingSquadInvitePath(path)}>
                    <Link href="/onboarding">Complete athlete profile</Link>
                  </Button>
                </>
              ) : (
                <Button onClick={handleAccept} disabled={accepting} className="w-full bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#18c5a1]">
                  {accepting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                  Accept and join squad
                </Button>
              )}
              {inviteError && <p role="alert" className="text-sm text-red-700">{inviteError}</p>}
            </>
          ) : (
            <p role="alert" className="text-sm text-red-700">This squad invitation is invalid or has expired.</p>
          )}

          <Button asChild variant="ghost" className="w-full text-[#5B6B7A]">
            <Link href="/"><ArrowLeft className="mr-2 h-4 w-4" />Back to Talent Graph</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
