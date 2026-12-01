'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import type { AthleteProfile, ClubMember } from '@/shared/types';
import { useCoachClub } from '@/features/coach/pages/coach-dashboard/coach-context';

export function useCoachRoster() {
  const firestore = useFirestore();
  const { clubId, membershipsLoaded } = useCoachClub();

  const affiliatedQuery = useMemoFirebase(() => (
    firestore && clubId
      ? query(collection(firestore, 'athletes'), where('affiliatedClubId', '==', clubId))
      : null
  ), [firestore, clubId]);
  const {
    data: affiliatedAthletes,
    isLoading: affiliatedLoading,
    error: affiliatedError,
  } = useCollection<AthleteProfile>(affiliatedQuery);

  const memberQuery = useMemoFirebase(() => (
    firestore && clubId
      ? query(
          collection(firestore, 'club_members'),
          where('clubId', '==', clubId),
          where('role', '==', 'athlete'),
          where('status', '==', 'active')
        )
      : null
  ), [firestore, clubId]);
  const {
    data: clubMembers,
    isLoading: membersLoading,
    error: membersError,
  } = useCollection<ClubMember>(memberQuery);

  const activeAffiliatedAthletes = useMemo(
    () => (affiliatedAthletes ?? []).filter(athlete => athlete.clubStatus !== 'pending' && athlete.clubStatus !== 'rejected'),
    [affiliatedAthletes]
  );
  const affiliatedIds = useMemo(
    () => new Set(activeAffiliatedAthletes.map(athlete => athlete.uid || athlete.id)),
    [activeAffiliatedAthletes]
  );
  const memberProfileIds = useMemo(() => (
    [...new Set((clubMembers ?? []).map(member => member.userId))]
      .filter(uid => uid && !affiliatedIds.has(uid))
  ), [clubMembers, affiliatedIds]);

  const [memberProfileState, setMemberProfileState] = useState<{
    clubId: string | null;
    athletes: AthleteProfile[];
    loading: boolean;
    error: Error | null;
  }>({ clubId: null, athletes: [], loading: false, error: null });
  const memberAthletes = memberProfileState.clubId === clubId ? memberProfileState.athletes : [];
  const memberProfilesLoading = memberProfileState.clubId === clubId && memberProfileState.loading;
  const memberProfilesError = memberProfileState.clubId === clubId ? memberProfileState.error : null;

  useEffect(() => {
    if (!firestore || !clubId || membersLoading) {
      setMemberProfileState({ clubId, athletes: [], loading: false, error: null });
      return;
    }

    if (memberProfileIds.length === 0) {
      setMemberProfileState({ clubId, athletes: [], loading: false, error: null });
      return;
    }

    const profiles = new Map<string, AthleteProfile>();
    const pending = new Set(memberProfileIds);
    setMemberProfileState({ clubId, athletes: [], loading: true, error: null });

    const markLoaded = (uid: string) => {
      pending.delete(uid);
      if (pending.size === 0) {
        setMemberProfileState(state => state.clubId === clubId ? { ...state, loading: false } : state);
      }
    };

    const unsubscribers = memberProfileIds.map(uid => onSnapshot(
      doc(firestore, 'athletes', uid),
      snapshot => {
        if (snapshot.exists()) {
          profiles.set(uid, { ...(snapshot.data() as AthleteProfile), uid });
        } else {
          profiles.delete(uid);
        }
        setMemberProfileState(state => state.clubId === clubId
          ? { ...state, athletes: [...profiles.values()] }
          : state);
        markLoaded(uid);
      },
      error => {
        setMemberProfileState(state => state.clubId === clubId ? { ...state, error } : state);
        markLoaded(uid);
      }
    ));

    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, [firestore, clubId, membersLoading, memberProfileIds]);

  const athletes = useMemo(() => {
    const byUid = new Map<string, AthleteProfile>();
    for (const athlete of activeAffiliatedAthletes) {
      const uid = athlete.uid || athlete.id;
      if (uid) byUid.set(uid, { ...athlete, uid });
    }
    for (const athlete of memberAthletes) {
      if (!byUid.has(athlete.uid)) byUid.set(athlete.uid, athlete);
    }
    return [...byUid.values()];
  }, [activeAffiliatedAthletes, memberAthletes]);

  return {
    athletes: membershipsLoaded && !affiliatedLoading && !membersLoading ? athletes : [],
    isLoading: !membershipsLoaded || affiliatedLoading || membersLoading || memberProfilesLoading,
    error: affiliatedError ?? membersError ?? memberProfilesError,
  };
}
