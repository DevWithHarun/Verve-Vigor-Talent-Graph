'use client';

import { useMemo } from 'react';
import { Link } from 'wouter';
import { collection, doc, limit, orderBy, query, where } from 'firebase/firestore';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import {
  Activity, AlertTriangle, Building2, Calendar, CheckCircle2, ChevronRight,
  Clock, Loader2, Plus, Settings, Star, Trophy, Users,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { ClubInvitationsCard } from '@/features/scout';
import { CoachClubInvitations } from '@/features/coach/components/club-invitations';
import { useFirestore, useCollection, useDoc, useMemoFirebase, useUser } from '@/integrations/firebase';
import { useCoachClub } from '@/features/coach/pages/coach-dashboard/coach-context';
import { useCoachRoster } from '@/features/coach/pages/coach-dashboard/use-coach-roster';
import { extractCSI, safeRenderNumber } from '@/shared/utils/utils';
import type { AthleteProfile, ClubMatch, ClubProfile, UserAccount } from '@/shared/types';

interface TrainingSession {
  id: string;
  clubId: string;
  title: string;
  date: string;
  duration: number;
  focus: string;
  attendees: string[];
  createdAt: string;
}

interface VerificationRecord {
  id: string;
  athleteId: string;
  athleteName: string;
  coachId: string;
  coachName: string;
  clubId: string;
  verifiedAt: string;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase();
}

function displayDate(value: string) {
  try {
    return format(parseISO(value), 'dd MMM');
  } catch {
    return value;
  }
}

function relativeTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : formatDistanceToNow(date, { addSuffix: true });
}

function scoreDifference(match: ClubMatch) {
  const score = match.score?.match(/^(\d+)\s*[-–:]\s*(\d+)$/);
  return score ? Number(score[1]) - Number(score[2]) : 0;
}

export default function CoachOverviewPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { clubId, clubName, membershipsLoaded, userAccount } = useCoachClub();
  const memberLoading = !membershipsLoaded;

  const clubRef = useMemoFirebase(
    () => (firestore && clubId ? doc(firestore, 'clubs', clubId) : null),
    [firestore, clubId]
  );
  const { data: clubProfile } = useDoc<ClubProfile>(clubRef);

  const { athletes, isLoading: athletesLoading, error: rosterError } = useCoachRoster();

  const matchesQuery = useMemoFirebase(
    () => (firestore && clubId
      ? query(collection(firestore, 'matches'), where('clubId', '==', clubId))
      : null),
    [firestore, clubId]
  );
  const { data: matches, isLoading: matchesLoading } = useCollection<ClubMatch>(matchesQuery);

  const sessionsQuery = useMemoFirebase(
    () => (firestore && clubId
      ? query(collection(firestore, 'training_sessions'), where('clubId', '==', clubId))
      : null),
    [firestore, clubId]
  );
  const { data: trainingSessions, isLoading: sessionsLoading } = useCollection<TrainingSession>(sessionsQuery);

  const verificationsQuery = useMemoFirebase(
    () => (firestore && user
      ? query(
          collection(firestore, 'verifications'),
          where('coachId', '==', user.uid),
          orderBy('verifiedAt', 'desc'),
          limit(10)
        )
      : null),
    [firestore, user?.uid]
  );
  const { data: verifications, isLoading: verificationsLoading } = useCollection<VerificationRecord>(verificationsQuery);

  const stats = useMemo(() => {
    const roster = athletes ?? [];
    const rated = roster.filter(athlete => extractCSI(athlete.compositeScoutingIndex) > 0);
    return {
      total: roster.length,
      verified: roster.filter(athlete => athlete.isVerified).length,
      pending: roster.filter(athlete => !athlete.isVerified).length,
      avgCSI: rated.length
        ? Math.round(rated.reduce((sum, athlete) => sum + extractCSI(athlete.compositeScoutingIndex), 0) / rated.length)
        : 0,
      highRisk: roster.filter(athlete => (athlete.riskIndex ?? 0) >= 60).length,
    };
  }, [athletes]);

  const nextSession = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return [...(trainingSessions ?? [])]
      .filter(session => session.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  }, [trainingSessions]);

  const resultMatches = useMemo(
    () => (matches ?? []).filter(match => !!match.result),
    [matches]
  );

  const thisMonthMatches = useMemo(() => {
    const now = new Date();
    return resultMatches.filter(match => {
      try {
        const date = parseISO(match.date);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      } catch {
        return false;
      }
    }).length;
  }, [resultMatches]);

  const season = useMemo(() => {
    const record = resultMatches.reduce((totals, match) => {
      if (match.result === 'W') totals.wins += 1;
      else if (match.result === 'D') totals.draws += 1;
      else if (match.result === 'L') totals.losses += 1;
      totals.goalDifference += scoreDifference(match);
      return totals;
    }, { wins: 0, draws: 0, losses: 0, goalDifference: 0 });
    return record;
  }, [resultMatches]);

  const upcomingMatches = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return [...(matches ?? [])]
      .filter(match => !match.result && !(match as ClubMatch & { isDraft?: boolean }).isDraft && match.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
  }, [matches]);

  const topPerformers = useMemo(
    () => [...(athletes ?? [])]
      .filter(athlete => extractCSI(athlete.compositeScoutingIndex) > 0)
      .sort((a, b) => extractCSI(b.compositeScoutingIndex) - extractCSI(a.compositeScoutingIndex))
      .slice(0, 3),
    [athletes]
  );

  const activityFeed = useMemo(() => {
    const items: { id: string; text: string; time: string }[] = [];

    (verifications ?? []).slice(0, 5).forEach(record => {
      items.push({
        id: `verification-${record.id}`,
        text: `You verified ${record.athleteName}'s profile`,
        time: record.verifiedAt,
      });
    });

    resultMatches
      .filter(match => !!match.createdAt)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .forEach(match => {
        items.push({
          id: `match-${match.id}`,
          text: `Match entered — vs ${match.opponent} (${match.result})`,
          time: match.createdAt,
        });
      });

    [...(trainingSessions ?? [])]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 3)
      .forEach(session => {
        items.push({
          id: `training-${session.id}`,
          text: `Training session created — ${session.title}`,
          time: session.createdAt,
        });
      });

    return items
      .sort((a, b) => b.time.localeCompare(a.time))
      .slice(0, 10);
  }, [verifications, resultMatches, trainingSessions]);

  if (memberLoading || athletesLoading || (clubId && (matchesLoading || sessionsLoading || verificationsLoading))) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#08806B]" />
      </div>
    );
  }

  if (!clubId) {
    const coachName = [userAccount?.firstName, userAccount?.lastName].filter(Boolean).join(' ')
      || user?.displayName
      || 'Coach';
    return (
      <div className="space-y-4">
        <div>
          <p className="coach-dashboard-muted text-xs font-bold uppercase tracking-widest">Coach dashboard</p>
          <h2 className="mt-1 text-xl font-extrabold">Connect with a club</h2>
        </div>
        <ClubInvitationsCard />
        <CoachClubInvitations coachUid={user?.uid ?? ''} coachName={coachName} />
        <section className="coach-dashboard-panel flex flex-col items-center gap-4 p-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F7F3]">
            <Building2 className="h-7 w-7 text-[#08806B]" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold">You’re not affiliated with a club yet</h3>
            <p className="coach-dashboard-muted mt-1 max-w-sm text-sm">
              Browse clubs and send a join request, or accept an invitation from a club admin.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/coach-dashboard/find-club">
              <Button className="gap-2 bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#08806B]">
                <Users className="h-4 w-4" /> Browse clubs
              </Button>
            </Link>
            <Link href="/coach-dashboard/settings">
              <Button variant="outline" className="gap-2">
                <Settings className="h-4 w-4" /> Settings
              </Button>
            </Link>
          </div>
        </section>
        <section className="coach-dashboard-panel p-4">
          <p className="coach-dashboard-muted mb-3 text-[11px] font-extrabold uppercase tracking-widest">What happens next?</p>
          <div className="space-y-3">
            {[
              'Find a club and submit a join request.',
              'The club admin reviews and approves your application.',
              'Manage your squad, training, matches, and analytics.',
            ].map((step, index) => (
              <div key={step} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E6F7F3] text-[10px] font-extrabold text-[#08806B]">
                  {index + 1}
                </span>
                <p className="pt-0.5 text-sm">{step}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const clubTitle = clubProfile?.clubName || clubName || 'Your club';
  const nextAction = stats.pending > 0
    ? { label: `Verify ${stats.pending} pending athlete${stats.pending === 1 ? '' : 's'}`, href: '/coach-dashboard/verify' }
    : thisMonthMatches === 0
      ? { label: 'Log your last match', href: '/coach-dashboard/match-entry' }
      : !nextSession
        ? { label: 'Schedule your next session', href: '/coach-dashboard/training' }
        : { label: 'View your upcoming schedule', href: '/coach-dashboard/schedule' };
  const goalDifference = season.goalDifference > 0 ? `+${season.goalDifference}` : `${season.goalDifference}`;

  const overviewTiles = [
    { label: 'Squad', value: stats.total, detail: 'athletes' },
    { label: 'Pending verifications', value: stats.pending, detail: 'awaiting review' },
    { label: 'Matches this month', value: thisMonthMatches, detail: 'logged' },
    { label: 'Next session', value: nextSession ? displayDate(nextSession.date) : 'None', detail: nextSession?.title ?? 'no upcoming' },
  ];

  const performanceTiles = [
    { label: 'Avg CSI', value: stats.avgCSI || '—', detail: 'rated athletes' },
    { label: 'High risk', value: stats.highRisk, detail: 'athletes' },
    { label: 'Season', value: `${season.wins}W ${season.draws}D ${season.losses}L`, detail: 'record' },
    { label: 'Goal diff', value: goalDifference, detail: 'season' },
  ];

  return (
    <div className="space-y-5">
      {rosterError && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Could not load this club's squad: {rosterError.message}
        </div>
      )}
      <section className="coach-dashboard-hero">
        <p className="coach-dashboard-muted text-xs font-semibold">Coach dashboard</p>
        <h2 className="mb-3 mt-0.5 text-xl font-extrabold">{clubTitle}</h2>
        <div className="grid grid-cols-2 gap-2">
          {overviewTiles.map(tile => (
            <div className="coach-dashboard-tile" key={tile.label}>
              <span className="coach-dashboard-muted block text-[11px]">{tile.label}</span>
              <b className="my-0.5 block truncate text-2xl font-extrabold">{tile.value}</b>
              <span className="coach-dashboard-muted block truncate text-[11px]">{tile.detail}</span>
            </div>
          ))}
        </div>
        <Link
          href={nextAction.href}
          className="coach-dashboard-action mt-3 flex w-full items-center justify-between gap-3 px-4 py-3.5 text-sm font-extrabold"
        >
          <span>{nextAction.label}</span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </Link>
      </section>

      <section>
        <h3 className="mb-2 text-[13px] font-extrabold text-[#08806B]">Performance</h3>
        <div className="grid grid-cols-2 gap-2 min-[900px]:grid-cols-4">
          {performanceTiles.map(tile => (
            <div className="coach-dashboard-tile" key={tile.label}>
              <span className="coach-dashboard-muted block text-xs">{tile.label}</span>
              <b className="my-0.5 block truncate text-2xl font-extrabold">{tile.value}</b>
              <span className="coach-dashboard-muted block text-[11px]">{tile.detail}</span>
            </div>
          ))}
        </div>
        <Link
          href="/coach-dashboard/analytics"
          className="coach-dashboard-chip mt-2 flex w-full items-center justify-center gap-1 px-3 py-2 text-sm font-extrabold"
        >
          View analytics <ChevronRight className="h-4 w-4" />
        </Link>
      </section>

      <section>
        <h3 className="mb-2 text-[13px] font-extrabold text-[#08806B]">Top performer</h3>
        {topPerformers[0] ? (
          <Link href="/coach-dashboard/squad" className="coach-dashboard-panel flex items-center gap-3 p-3.5">
            <Avatar className="h-10 w-10 rounded-xl">
              <AvatarImage src={topPerformers[0].photoUrl} className="rounded-xl object-cover" />
              <AvatarFallback className="rounded-xl bg-[#0B2A3A] font-extrabold text-white">
                {initials(`${topPerformers[0].firstName} ${topPerformers[0].lastName}`)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold">{topPerformers[0].firstName} {topPerformers[0].lastName}</p>
              <p className="coach-dashboard-muted text-xs">{topPerformers[0].position || 'Athlete'} · {topPerformers[0].age} yrs</p>
            </div>
            <b className="text-xl font-extrabold text-[#08806B]">
              {safeRenderNumber(topPerformers[0].compositeScoutingIndex, '—')}
            </b>
          </Link>
        ) : (
          <div className="coach-dashboard-panel coach-dashboard-muted p-4 text-sm">
            Ratings appear here after athletes have recorded performance data.
          </div>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[13px] font-extrabold text-[#08806B]">Upcoming fixtures</h3>
          <Link href="/coach-dashboard/schedule" className="coach-dashboard-muted text-xs font-bold">Full schedule</Link>
        </div>
        {upcomingMatches.length ? upcomingMatches.map(match => (
          <div className="coach-dashboard-panel mb-2 flex items-center gap-3 p-3" key={match.id}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F3]">
              <Trophy className="h-4 w-4 text-[#08806B]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold">vs {match.opponent}</p>
              <p className="coach-dashboard-muted truncate text-xs">{match.competition || 'Fixture'}</p>
              {(match as ClubMatch & { kickoff?: string }).kickoff && (
                <p className="coach-dashboard-muted text-[10px]">
                  Kickoff {(match as ClubMatch & { kickoff?: string }).kickoff}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold">{displayDate(match.date)}</p>
              <Link
                href={`/coach-dashboard/match-entry?fixture=${encodeURIComponent(match.id)}`}
                className="mt-1 inline-block text-[10px] font-extrabold text-[#08806B]"
              >
                Log result
              </Link>
            </div>
          </div>
        )) : (
          <div className="coach-dashboard-panel coach-dashboard-muted p-4 text-center text-sm">
            <Calendar className="mx-auto mb-2 h-7 w-7 opacity-60" />
            <p className="font-bold">No upcoming matches</p>
            <Link href="/coach-dashboard/schedule" className="mt-2 inline-flex items-center gap-1 font-extrabold text-[#08806B]">
              <Plus className="h-3.5 w-3.5" /> Schedule match
            </Link>
          </div>
        )}
      </section>

      <section className="coach-dashboard-panel p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[13px] font-extrabold">
            <Clock className="h-4 w-4 text-[#08806B]" /> Recent activity
          </h3>
          <span className="coach-dashboard-muted text-[10px] font-bold">Last 10 events</span>
        </div>
        {activityFeed.length ? (
          <div>
            {activityFeed.map((item, index) => (
              <div className="flex items-start gap-3 py-2" key={item.id}>
                <div className="flex flex-col items-center self-stretch">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00B38F]" />
                  {index < activityFeed.length - 1 && <span className="mt-1 w-px flex-1 bg-[#E3EAEF]" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold leading-snug">{item.text}</p>
                  <p className="coach-dashboard-muted mt-0.5 text-[10px] font-bold">{relativeTime(item.time)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="coach-dashboard-muted py-6 text-center">
            <Activity className="mx-auto mb-2 h-8 w-8 opacity-40" />
            <p className="text-sm font-bold">No activity yet</p>
            <p className="mt-1 text-xs">Verified athletes, match results, and training sessions will appear here.</p>
          </div>
        )}
      </section>

      <section className="coach-dashboard-panel p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[13px] font-extrabold">
            <Star className="h-4 w-4 text-[#08806B]" /> Squad leaders · CSI ranking
          </h3>
          <Link href="/coach-dashboard/squad" className="coach-dashboard-muted flex shrink-0 items-center gap-1 text-[10px] font-extrabold uppercase">
            View all <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
        {topPerformers.length ? (
          <div className="space-y-2">
            {topPerformers.map((athlete, index) => {
              const name = `${athlete.firstName} ${athlete.lastName}`;
              return (
                <Link
                  href="/coach-dashboard/squad"
                  className="coach-dashboard-tile flex items-center gap-3 p-2.5"
                  key={athlete.uid}
                >
                  <b className="w-5 shrink-0 text-[11px] text-[#08806B]">#{index + 1}</b>
                  <Avatar className="h-8 w-8 shrink-0 rounded-lg">
                    <AvatarImage src={athlete.photoUrl} className="rounded-lg object-cover" />
                    <AvatarFallback className="rounded-lg bg-[#0B2A3A] text-xs font-extrabold text-white">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold">{name}</p>
                    <p className="coach-dashboard-muted text-[10px]">{athlete.position || 'Athlete'} · {athlete.age} yrs</p>
                  </div>
                  <span className="text-right">
                    <b className="block text-lg font-extrabold text-[#08806B]">
                      {safeRenderNumber(athlete.compositeScoutingIndex, '—')}
                    </b>
                    <small className="coach-dashboard-muted text-[9px]">CSI</small>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="coach-dashboard-muted py-5 text-center text-sm">
            No rated athletes yet. Squad rankings appear when verified performance data is available.
          </div>
        )}
      </section>

      {stats.highRisk > 0 && (
        <Link href="/coach-dashboard/squad" className="coach-dashboard-chip flex items-center gap-2 p-3 text-sm font-bold">
          <AlertTriangle className="h-4 w-4" />
          {stats.highRisk} athlete{stats.highRisk === 1 ? '' : 's'} flagged high risk
          <ChevronRight className="ml-auto h-4 w-4" />
        </Link>
      )}

      {stats.pending === 0 && (
        <div className="coach-dashboard-chip flex items-center gap-2 p-3 text-xs font-extrabold uppercase">
          <CheckCircle2 className="h-4 w-4" /> All athletes verified
        </div>
      )}
    </div>
  );
}
