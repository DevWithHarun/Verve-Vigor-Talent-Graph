'use client';

import { useUser, useFirestore, useCollection, useMemoFirebase, useDoc } from '@/integrations/firebase';
import { collection, query, where, doc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/shared/ui/card';
import { Link } from 'wouter';
import { Loader2, ShieldCheck, Clock, Trophy, Target, BookOpen, TrendingUp, CheckCircle2, AlertTriangle, ShieldAlert, Users, CalendarDays, ArrowRight, UserPlus, Activity, Megaphone, Plus } from 'lucide-react';
import type { ClubMember, ScoutConnection, AthleteProfile, ClubProfile, ClubMatch } from '@/shared/types';
import { Avatar, AvatarImage, AvatarFallback } from '@/shared/ui/avatar';
import React, { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Badge } from '@/shared/ui/badge';
import { PerformanceAlerts } from '@/features/club/components/performance-alerts';
import { SquadAnalytics } from '@/features/club/components/squad-analytics';
import { RecruitmentPipeline } from '@/features/club/components/recruitment-pipeline';
import { extractCSI, safeRenderNumber } from '@/shared/utils/utils';
import { SquadPlayerInviteDialog } from '@/features/club/components/squad-player-invite-dialog';
import { WeeklyAvailabilityDialog, type ReadinessGroup } from '@/features/club/components/weekly-availability-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';

function getReadinessGroup(athlete: AthleteProfile): ReadinessGroup {
  const readiness = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        ((athlete.readinessTier === 'Elite' || athlete.readinessTier === 'Pro') ? 90 : athlete.readinessTier === 'Advanced' ? 80 : athlete.readinessTier === 'Semi-Pro' ? 70 : athlete.readinessTier === 'Developing' ? 55 : 45) -
          Math.min(athlete.riskIndex || 0, 40) +
          (athlete.isVerified ? 10 : 0)
      )
    )
  );
  return readiness >= 80 ? 'available' : readiness >= 65 ? 'doubtful' : readiness >= 45 ? 'injured' : 'suspended';
}

function getCurrentWeekStart() {
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const month = String(monday.getMonth() + 1).padStart(2, '0');
  const day = String(monday.getDate()).padStart(2, '0');
  return `${monday.getFullYear()}-${month}-${day}`;
}

export default function ClubOverviewPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const [posFilter, setPosFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [editingStatus, setEditingStatus] = useState<ReadinessGroup | null>(null);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamError, setTeamError] = useState('');
  const [isCreatingTeam, setIsCreatingTeam] = useState(false);
  const [weekStart] = useState(getCurrentWeekStart);

  const clubMemberQuery = useMemoFirebase(() => (
    firestore && user ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid)) : null
  ), [firestore, user]);
  const { data: clubMemberships, isLoading: isMembershipLoading } = useCollection<ClubMember>(clubMemberQuery);
  const clubId = clubMemberships?.[0]?.clubId;

  const clubRef = useMemoFirebase(() => (firestore && clubId ? doc(firestore, 'clubs', clubId) : null), [firestore, clubId]);
  const { data: clubProfile } = useDoc<ClubProfile>(clubRef);
  const clubTeamsQuery = useMemoFirebase(() => (
    firestore && clubId ? collection(firestore, 'clubs', clubId, 'teams') : null
  ), [firestore, clubId]);
  const { data: clubTeams } = useCollection<{ name?: string }>(clubTeamsQuery);

  const connectionsQuery = useMemoFirebase(() => (
    firestore && clubId ? query(collection(firestore, 'scout_connections'), where('clubId', '==', clubId), where('status', '==', 'accepted')) : null
  ), [firestore, clubId]);
  const { data: connections, isLoading: isConnectionsLoading } = useCollection<ScoutConnection>(connectionsQuery);

  // Also fetch directly-added athletes from club_members (role=athlete, status=active)
  const directMembersQuery= useMemoFirebase(() => (
    firestore && clubId
      ? query(collection(firestore, 'club_members'), where('clubId', '==', clubId), where('role', '==', 'athlete'), where('status', '==', 'active'))
      : null
  ), [firestore, clubId]);
  const { data: directMembers, isLoading: isDirectMembersLoading } = useCollection<ClubMember>(directMembersQuery);

  // Merge athlete IDs from both sources (scout connections + direct adds)
  const athleteIds = React.useMemo(() => {
    const fromConnections = connections?.map(c => c.athleteId) || [];
    const fromDirectMembers = directMembers?.map(m => m.userId) || [];
    return [...new Set([...fromConnections, ...fromDirectMembers])];
  }, [connections, directMembers]);

  const athletesQuery = useMemoFirebase(() => (
    firestore && athleteIds.length > 0 ? query(collection(firestore, 'athletes'), where('uid', 'in', athleteIds)) : null
  ), [firestore, athleteIds.join(',')]);
  const { data: athletes, isLoading: isAthletesLoading } = useCollection<AthleteProfile>(athletesQuery);

  const matchesQuery = useMemoFirebase(() => (
    firestore && clubId ? query(collection(firestore, 'matches'), where('clubId', '==', clubId)) : null
  ), [firestore, clubId]);
  const { data: matches } = useCollection<ClubMatch>(matchesQuery);

  const teamOptions = React.useMemo(
    () => [...new Set([
      ...(athletes ?? []).map(athlete => athlete.team?.trim()),
      ...(clubTeams ?? []).map(team => team.name?.trim()),
    ].filter((team): team is string => !!team))].sort(),
    [athletes, clubTeams]
  );
  const filteredAthletes = React.useMemo(() => (
    (athletes ?? []).filter(athlete => {
      const matchesPosition = posFilter === 'all' || athlete.position?.toLowerCase() === posFilter.toLowerCase();
      const matchesTier = tierFilter === 'all' || athlete.readinessTier?.toLowerCase() === tierFilter.toLowerCase();
      const matchesTeam = teamFilter === 'all' || athlete.team?.trim() === teamFilter;
      return matchesPosition && matchesTier && matchesTeam;
    })
  ), [athletes, posFilter, tierFilter, teamFilter]);

  const upcomingMatch = React.useMemo(() => (
    (matches ?? [])
      .filter(match => !match.result && Number.isFinite(new Date(match.date).getTime()) && new Date(match.date).getTime() >= Date.now())
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0] ?? null
  ), [matches]);

  const seasonStats = React.useMemo(() => {
    if (!matches || matches.length === 0) return null;
    const played = matches.filter(m => m.result).length;
    const wins = matches.filter(m => m.result === 'W').length;
    const draws = matches.filter(m => m.result === 'D').length;
    const losses = matches.filter(m => m.result === 'L').length;
    let goalsFor = 0, goalsAgainst = 0;
    matches.forEach(m => {
      if (m.score) {
        const parts = m.score.split('-').map(s => parseInt(s.trim(), 10));
        if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
          goalsFor += parts[0];
          goalsAgainst += parts[1];
        }
      }
    });
    const totalYellows = matches.reduce((s, m) => s + (m.totalYellowCards || 0), 0);
    const totalReds = matches.reduce((s, m) => s + (m.totalRedCards || 0), 0);
    return { played, wins, draws, losses, goalsFor, goalsAgainst, goalDiff: goalsFor - goalsAgainst, totalYellows, totalReds };
  }, [matches]);

  const leaderboards = React.useMemo(() => {
    if (filteredAthletes.length === 0) return { topScorer: null, topAssister: null, mostBooked: null };
    let topScorer: { name: string; value: number; photo?: string; position?: string } | null = null;
    let topAssister: { name: string; value: number; photo?: string; position?: string } | null = null;
    let mostBooked: { name: string; value: number; photo?: string; position?: string } | null = null;
    filteredAthletes.forEach(a => {
      const goals = (a.matchHistory || []).reduce((s, m) => s + (m.goals || 0), 0);
      const assists = (a.matchHistory || []).reduce((s, m) => s + (m.assists || 0), 0);
      const bookings = (a.matchHistory || []).reduce((s, m) => s + (m.yellowCards || 0) + (m.redCards || 0), 0);
      const name = `${a.firstName} ${a.lastName}`;
      if (!topScorer || goals > topScorer.value) topScorer = { name, value: goals, photo: a.photoUrl, position: a.position };
      if (!topAssister || assists > topAssister.value) topAssister = { name, value: assists, photo: a.photoUrl, position: a.position };
      if (!mostBooked || bookings > mostBooked.value) mostBooked = { name, value: bookings, photo: a.photoUrl, position: a.position };
    });
    return { topScorer, topAssister, mostBooked };
  }, [filteredAthletes]);

  const stats = React.useMemo(() => {
    if (!athletes) return { count: 0, avgAge: 0, avgCSI: 0, verified: 0, pending: 0 };
    const totalCSI = filteredAthletes.reduce((acc, a) => acc + extractCSI(a.compositeScoutingIndex), 0);
    const totalAge = filteredAthletes.reduce((acc, a) => acc + (a.age || 0), 0);
    return {
      count: filteredAthletes.length,
      avgAge: filteredAthletes.length > 0 ? (totalAge / filteredAthletes.length).toFixed(1) : 0,
      avgCSI: filteredAthletes.length > 0 ? Math.round(totalCSI / filteredAthletes.length) : 0,
      verified: filteredAthletes.filter(a => a.isVerified).length,
      pending: filteredAthletes.filter(a => !a.isVerified).length,
    };
  }, [athletes, filteredAthletes]);
  const squadCount = athletes?.length ?? 0;

  const readinessCounts = React.useMemo(() => {
    if (!athletes) return { available: 0, doubtful: 0, injured: 0, suspended: 0 };
    return filteredAthletes.reduce(
      (acc, athlete) => {
        acc[getReadinessGroup(athlete)] += 1;
        return acc;
      },
      { available: 0, doubtful: 0, injured: 0, suspended: 0 }
    );
  }, [athletes, filteredAthletes]);

  const isClubAdmin = React.useMemo(() => {
    return clubMemberships?.some(m => m.role === 'admin') ?? false;
  }, [clubMemberships]);

  const createTeam = async () => {
    const name = teamName.trim();
    if (!name || name.length > 60 || !clubId) {
      setTeamError(!clubId ? 'No club is available for this account.' : 'Enter a team name of up to 60 characters.');
      return;
    }
    setIsCreatingTeam(true);
    setTeamError('');
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error('Sign in again to create a team.');
      const response = await fetch('/api/messaging/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ clubId, name }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not create this team.');
      setTeamName('');
      setTeamDialogOpen(false);
      setTeamFilter(name);
    } catch (error) {
      setTeamError(error instanceof Error ? error.message : 'Could not create this team.');
    } finally {
      setIsCreatingTeam(false);
    }
  };

  const openReadinessEditor = (status: ReadinessGroup) => setEditingStatus(status);

  const positionSnapshot = [
    { label: 'GK', matches: (position: string) => /goal|keeper|\bgk\b/.test(position) },
    { label: 'DEF', matches: (position: string) => /defen|back|\bcb\b|\blb\b|\brb\b/.test(position) },
    { label: 'MID', matches: (position: string) => /mid|\bcm\b|\bdm\b|\bam\b/.test(position) },
    { label: 'WNG', matches: (position: string) => /wing|wide|\brw\b|\blw\b/.test(position) },
    { label: 'FWD', matches: (position: string) => /forward|striker|attack/.test(position) },
  ].map(group => ({
    label: group.label,
    count: filteredAthletes.filter(athlete => group.matches((athlete.position || '').toLowerCase())).length,
  }));
  const ageProfile = [
    { label: 'U18', matches: (age: number) => age > 0 && age < 18 },
    { label: '18–21', matches: (age: number) => age >= 18 && age <= 21 },
    { label: '22–25', matches: (age: number) => age >= 22 && age <= 25 },
    { label: '26–29', matches: (age: number) => age >= 26 && age <= 29 },
    { label: '30+', matches: (age: number) => age >= 30 },
  ].map(group => ({
    label: group.label,
    count: filteredAthletes.filter(athlete => group.matches(athlete.age || 0)).length,
  }));
  const maxAgeCount = Math.max(1, ...ageProfile.map(group => group.count));
  const topCsiPlayers = [...filteredAthletes]
    .sort((a, b) => extractCSI(b.compositeScoutingIndex) - extractCSI(a.compositeScoutingIndex))
    .slice(0, 3);
  const nextStep = !athletes?.length
    ? { label: 'Add your first player', href: '/club-dashboard/requests', icon: UserPlus }
    : !upcomingMatch
    ? { label: 'Schedule your next match', href: '/club-dashboard/matches', icon: CalendarDays }
    : stats.pending > 0
    ? { label: 'Review unverified players', href: '/club-dashboard/verification', icon: ShieldCheck }
    : { label: 'Open your squad', href: '/club-dashboard/athletes', icon: Users };
  const readinessPercent = stats.count ? Math.round((readinessCounts.available / stats.count) * 100) : 0;
  const freshnessPercent = stats.count
    ? Math.round((filteredAthletes.filter(athlete => {
        const updatedAt = new Date(athlete.updatedAt).getTime();
        const age = Date.now() - updatedAt;
        return Number.isFinite(updatedAt) && age >= 0 && age <= 30 * 24 * 60 * 60 * 1000;
      }).length / stats.count) * 100)
    : 0;
  const upcomingMatchDate = upcomingMatch
    ? new Date(upcomingMatch.date).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : null;

  if (isMembershipLoading || isConnectionsLoading || isDirectMembersLoading || (athleteIds.length > 0 && isAthletesLoading)) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-11 w-11 rounded-xl border border-[#E3EAEF] shadow-sm">
              <AvatarImage src={clubProfile?.logoUrl} alt={clubProfile?.clubName || 'Club'} className="rounded-xl object-cover" />
              <AvatarFallback className="rounded-xl bg-[#0B2A3A] text-sm font-extrabold text-white">
                {clubProfile?.clubName?.[0] ?? 'C'}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-xs font-semibold text-[#5B6B7A] dark:text-slate-400">Club overview</p>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B2B] dark:text-slate-100">
                  {clubProfile?.clubName || 'Your club'}
                </h2>
                {isClubAdmin && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-full"
                    aria-label="Add team"
                    title="Add team"
                    onClick={() => { setTeamError(''); setTeamDialogOpen(true); }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter dashboard by team">
            <button
              type="button"
              onClick={() => setTeamFilter('all')}
              aria-pressed={teamFilter === 'all'}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${teamFilter === 'all' ? 'border-[#0B2A3A] bg-[#0B2A3A] text-white' : 'border-[#E3EAEF] bg-white text-[#5B6B7A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C25] dark:text-slate-300'}`}
            >
              All teams
            </button>
            {teamOptions.map(team => (
              <button
                type="button"
                key={team}
                onClick={() => setTeamFilter(team)}
                aria-pressed={teamFilter === team}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${teamFilter === team ? 'border-[#0B2A3A] bg-[#0B2A3A] text-white' : 'border-[#E3EAEF] bg-white text-[#5B6B7A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111C25] dark:text-slate-300'}`}
              >
                {team}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={posFilter} onValueChange={setPosFilter}>
            <SelectTrigger className="h-9 min-h-[40px] w-[calc(50%-0.25rem)] min-w-[140px] flex-1 rounded-xl border-[#E3EAEF] bg-white text-xs font-bold dark:border-slate-700 dark:bg-[#111C25]">
              <SelectValue placeholder="Position" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Positions</SelectItem>
              <SelectItem value="forward">Forward</SelectItem>
              <SelectItem value="midfielder">Midfielder</SelectItem>
              <SelectItem value="defender">Defender</SelectItem>
              <SelectItem value="goalkeeper">Goalkeeper</SelectItem>
            </SelectContent>
          </Select>
          <Select value={tierFilter} onValueChange={setTierFilter}>
            <SelectTrigger className="h-9 min-h-[40px] w-[calc(50%-0.25rem)] min-w-[140px] flex-1 rounded-xl border-[#E3EAEF] bg-white text-xs font-bold dark:border-slate-700 dark:bg-[#111C25]">
              <SelectValue placeholder="Tier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tiers</SelectItem>
              <SelectItem value="pro">Pro</SelectItem>
              <SelectItem value="semi-pro">Semi-Pro</SelectItem>
              <SelectItem value="developing">Developing</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <section className="rounded-[24px] bg-gradient-to-br from-[#0B2A3A] to-[#0E4A50] p-4 text-white shadow-lg sm:p-5">
          <p className="text-xs font-semibold text-[#9FD8CC]">Your club at a glance</p>
          <h1 className="mt-1 text-[22px] font-extrabold tracking-tight">{clubProfile?.clubName || 'Club overview'}</h1>
          <p className="mb-4 text-xs text-[#B7E3D9]">{clubProfile?.location || 'Manage your squad, fixtures, and club activity.'}</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Players', value: stats.count, hint: teamFilter === 'all' ? 'Across the club' : teamFilter },
              { label: 'Verified', value: `${stats.count ? Math.round((stats.verified / stats.count) * 100) : 0}%`, hint: `${stats.verified} verified` },
              { label: 'Avg. CSI', value: stats.avgCSI, hint: 'Squad rating' },
            ].map(stat => (
              <div key={stat.label} className="min-w-0 rounded-[14px] bg-white/10 p-2.5 sm:p-3">
                <span className="text-[10px] font-semibold text-[#B7E3D9]">{stat.label}</span>
                <b className="mt-1 block truncate text-xl font-extrabold sm:text-2xl">{stat.value}</b>
                <span className="block truncate text-[9px] text-[#B7E3D9]">{stat.hint}</span>
              </div>
            ))}
          </div>
          <Link
            href={nextStep.href}
            className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-[#00B38F] px-4 py-3 text-sm font-extrabold text-[#032B23] transition hover:bg-[#18c5a1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E4A50]"
          >
            <span className="flex items-center gap-2"><nextStep.icon className="h-4 w-4" />{nextStep.label}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          {squadCount < 11 ? (
            <button
              type="button"
              onClick={() => setInviteDialogOpen(true)}
              className="mt-2 flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white px-4 py-3 text-left text-sm font-extrabold text-[#0B1B2B] shadow-sm transition hover:bg-[#E6F7F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#08806B]" />
                {`Add players: ${squadCount} of 11 in squad`}
              </span>
              <ArrowRight className="h-4 w-4 text-[#08806B]" />
            </button>
          ) : (
            <Link
              href="/club-dashboard/athletes"
              className="mt-2 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="flex items-center gap-2"><Users className="h-4 w-4" />Squad places filled</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">Quick actions</h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {[
              { label: 'Add player', detail: 'Invite to squad', icon: UserPlus, tone: 'bg-[#00B38F] text-[#032B23]', href: '/club-dashboard/requests' },
              { label: 'Schedule match', detail: 'Create a fixture', icon: CalendarDays, tone: 'bg-[#0E4A50] text-white', href: '/club-dashboard/matches' },
              { label: 'Log a match', detail: 'Record a result', icon: Trophy, tone: 'bg-[#0B2A3A] text-white', href: '/club-dashboard/matches' },
              { label: 'Messages', detail: 'Conversations and requests', icon: Megaphone, tone: 'bg-[#0B2A3A] text-white', href: '/messages' },
            ].map(action => (
              <Link
                key={action.label}
                href={action.href}
                className="min-w-0 rounded-[18px] border border-[#E3EAEF] bg-white p-2.5 text-[#0B1B2B] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B38F] dark:border-slate-800 dark:bg-[#111C25] dark:text-slate-100 sm:p-3"
              >
                <span className={`grid h-8 w-8 place-items-center rounded-[10px] ${action.tone}`}>
                  <action.icon className="h-4 w-4" />
                </span>
                <b className="mt-2 block truncate text-xs sm:text-sm">{action.label}</b>
                <span className="mt-0.5 block truncate text-[10px] text-[#5B6B7A] dark:text-slate-400">{action.detail}</span>
              </Link>
            ))}
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">
                <CalendarDays className="h-4 w-4" /> Next match
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              {upcomingMatch ? (
                <Link href="/club-dashboard/matches" className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F6F8] p-3 transition hover:bg-[#E6F7F3] dark:bg-slate-800/60 dark:hover:bg-emerald-950/30">
                  <div className="min-w-0">
                    <b className="block truncate text-sm">{upcomingMatch.opponent}</b>
                    <span className="text-xs text-[#5B6B7A] dark:text-slate-400">{upcomingMatchDate}{upcomingMatch.location ? ` · ${upcomingMatch.location}` : ''}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#08806B]" />
                </Link>
              ) : (
                <div className="rounded-xl border border-dashed border-[#E3EAEF] p-3 dark:border-slate-700">
                  <p className="text-sm font-bold">No upcoming fixture</p>
                  <Link href="/club-dashboard/matches" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#08806B] hover:underline dark:text-emerald-300">
                    Schedule a match <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">
                <Users className="h-4 w-4" /> Squad snapshot
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-5 gap-2 px-4 pb-4 pt-0">
              {positionSnapshot.map(position => (
                <div key={position.label} className="rounded-xl border border-[#E3EAEF] bg-[#F3F6F8] p-2 text-center dark:border-slate-700 dark:bg-slate-800/60">
                  <b className="block text-lg">{position.count}</b>
                  <span className="text-[9px] font-bold text-[#5B6B7A] dark:text-slate-400">{position.label}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">
                <Activity className="h-4 w-4" /> Squad readiness estimate
              </CardTitle>
              <CardDescription className="text-[10px]">Select a group to review those players and set who can play this week.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4 pt-0">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { key: 'available', label: 'Ready', value: readinessCounts.available, color: 'text-emerald-600' },
                  { key: 'doubtful', label: 'Watch', value: readinessCounts.doubtful, color: 'text-amber-600' },
                  { key: 'injured', label: 'At risk', value: readinessCounts.injured, color: 'text-orange-600' },
                  { key: 'suspended', label: 'High risk', value: readinessCounts.suspended, color: 'text-rose-600' },
                ].map(item => (
                  isClubAdmin ? (
                    <button
                      type="button"
                      key={item.key}
                      onClick={() => openReadinessEditor(item.key as ReadinessGroup)}
                      className="rounded-xl border border-[#E3EAEF] bg-[#F3F6F8] p-2 text-left transition hover:border-[#00B38F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B38F] dark:border-slate-700 dark:bg-slate-800/60"
                      aria-label={`Set this week's availability for ${item.label.toLowerCase()} players`}
                    >
                      <span className="block truncate text-[9px] font-bold text-[#5B6B7A] dark:text-slate-400">{item.label}</span>
                      <b className={`mt-1 block text-xl ${item.color}`}>{item.value}</b>
                    </button>
                  ) : (
                    <div key={item.key} className="rounded-xl border border-[#E3EAEF] bg-[#F3F6F8] p-2 dark:border-slate-700 dark:bg-slate-800/60">
                      <span className="block truncate text-[9px] font-bold text-[#5B6B7A] dark:text-slate-400">{item.label}</span>
                      <b className={`mt-1 block text-xl ${item.color}`}>{item.value}</b>
                    </div>
                  )
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#5B6B7A] dark:text-slate-400">Ready estimate</span>
                <b>{readinessPercent}%</b>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#E3EAEF] dark:bg-slate-700">
                <div className="h-full rounded-full bg-[#00B38F] transition-all" style={{ width: `${Math.min(100, readinessPercent)}%` }} />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">
                <Trophy className="h-4 w-4" /> Top players
              </CardTitle>
              <CardDescription className="text-[10px]">Ranked by current CSI scores.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 px-4 pb-4 pt-0">
              {topCsiPlayers.length ? topCsiPlayers.map(player => (
                <Link key={player.uid} href={`/club-dashboard/athletes/${player.uid}/reports`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-[#F3F6F8] dark:hover:bg-slate-800/60">
                  <Avatar className="h-9 w-9 rounded-xl">
                    <AvatarImage src={player.photoUrl} alt={`${player.firstName} ${player.lastName}`} />
                    <AvatarFallback className="rounded-xl bg-[#E6F7F3] text-xs font-extrabold text-[#08806B]">
                      {player.firstName?.[0]}{player.lastName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-xs">{player.firstName} {player.lastName}</b>
                    <span className="text-[10px] text-[#5B6B7A] dark:text-slate-400">{player.position || 'Position not set'}{player.age ? ` · ${player.age} yrs` : ''}</span>
                  </span>
                  <b className="text-base text-[#0B2A3A] dark:text-emerald-300">{extractCSI(player.compositeScoutingIndex)}</b>
                </Link>
              )) : (
                <p className="rounded-xl border border-dashed border-[#E3EAEF] p-4 text-xs text-[#5B6B7A] dark:border-slate-700 dark:text-slate-400">
                  CSI rankings appear after players have match data.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">Age profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 px-4 pb-4 pt-0">
              {ageProfile.map(group => (
                <div key={group.label} className="flex items-center gap-2 text-[10px]">
                  <span className="w-10 text-[#5B6B7A] dark:text-slate-400">{group.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E3EAEF] dark:bg-slate-700">
                    <div className="h-full rounded-full bg-[#00B38F]" style={{ width: `${(group.count / maxAgeCount) * 100}%` }} />
                  </div>
                  <b className="w-4 text-right">{group.count}</b>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">Data quality</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-4 pb-4 pt-0">
              <div className="flex items-center justify-between text-xs"><span>Verified players</span><b>{stats.count ? Math.round((stats.verified / stats.count) * 100) : 0}%</b></div>
              <div className="h-2 overflow-hidden rounded-full bg-[#E3EAEF] dark:bg-slate-700">
                <div className="h-full rounded-full bg-[#00B38F]" style={{ width: `${stats.count ? (stats.verified / stats.count) * 100 : 0}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-[#5B6B7A] dark:text-slate-400"><span>Matches logged</span><b className="text-[#0B1B2B] dark:text-slate-100">{seasonStats?.played ?? 0}</b></div>
              <Link href="/club-dashboard/verification" className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#08806B] hover:underline dark:text-emerald-300">
                Verify players <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>

          <Card className="rounded-[18px] border border-[#E3EAEF] bg-white shadow-sm dark:border-slate-800 dark:bg-[#111C25]">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-[13px] font-extrabold text-[#08806B] dark:text-emerald-300">Scout interest</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <b className="text-2xl font-extrabold">{connections?.length ?? 0}</b>
              <p className="mt-1 text-[10px] text-[#5B6B7A] dark:text-slate-400">Accepted scout connections</p>
              <Link href="/club-dashboard/scouts" className="mt-2 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#08806B] hover:underline dark:text-emerald-300">
                View scouts <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <SquadPlayerInviteDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        clubId={clubId || ''}
        clubName={clubProfile?.clubName || 'Your club'}
        teamOptions={teamOptions}
        defaultTeam={teamFilter === 'all' ? teamOptions[0] || 'First XI' : teamFilter}
        currentCount={squadCount}
      />
      <WeeklyAvailabilityDialog
        open={Boolean(editingStatus)}
        onOpenChange={open => { if (!open) setEditingStatus(null); }}
        clubId={clubId || ''}
        weekStart={weekStart}
        readinessGroup={editingStatus}
        players={editingStatus ? filteredAthletes.filter(player => getReadinessGroup(player) === editingStatus) : []}
      />
      <Dialog open={teamDialogOpen} onOpenChange={open => { if (!isCreatingTeam) setTeamDialogOpen(open); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add a club team</DialogTitle>
            <DialogDescription>A team room will be available in Messages as soon as the team is created.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              value={teamName}
              onChange={event => setTeamName(event.target.value.slice(0, 60))}
              maxLength={60}
              placeholder="Team name"
              aria-label="Team name"
              onKeyDown={event => { if (event.key === 'Enter') void createTeam(); }}
            />
            {teamError && <p role="alert" className="text-sm text-destructive">{teamError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isCreatingTeam} onClick={() => setTeamDialogOpen(false)}>Cancel</Button>
            <Button type="button" disabled={isCreatingTeam || !teamName.trim()} onClick={() => void createTeam()}>
              {isCreatingTeam ? 'Creating…' : 'Create team'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Season Record + Leaderboards */}
      {seasonStats && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Season Record */}
          <Card className="border-none shadow-xl bg-background overflow-hidden">
            <CardHeader className="bg-neutral-950 text-white p-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-400" />
                <CardTitle className="text-sm font-black uppercase tracking-widest">Season Record</CardTitle>
              </div>
              <CardDescription className="text-[10px] font-bold uppercase tracking-tight text-neutral-400">{seasonStats.played} matches played</CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-4 gap-3 mb-5">
                {[
                  { label: 'Win', value: seasonStats.wins, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-950/30', border: 'border-green-200 dark:border-green-900' },
                  { label: 'Draw', value: seasonStats.draws, color: 'text-neutral-500', bg: 'bg-muted/40', border: 'border-border' },
                  { label: 'Loss', value: seasonStats.losses, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-950/30', border: 'border-red-200 dark:border-red-900' },
                  { label: 'GD', value: seasonStats.goalDiff > 0 ? `+${seasonStats.goalDiff}` : seasonStats.goalDiff, color: seasonStats.goalDiff >= 0 ? 'text-green-600' : 'text-red-600', bg: 'bg-muted/40', border: 'border-border' },
                ].map(stat => (
                  <div key={stat.label} className={`rounded-xl border p-3 text-center ${stat.bg} ${stat.border}`}>
                    <p className={`text-2xl font-black leading-none ${stat.color}`}>{stat.value}</p>
                    <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mt-1">{stat.label}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="text-muted-foreground">Goals For / Against</span>
                  <span className="font-black">{seasonStats.goalsFor} <span className="text-muted-foreground">—</span> {seasonStats.goalsAgainst}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden flex">
                  <div className="h-full bg-green-500 transition-all" style={{ width: `${(seasonStats.goalsFor / Math.max(seasonStats.goalsFor + seasonStats.goalsAgainst, 1)) * 100}%` }} />
                  <div className="h-full bg-red-400 transition-all" style={{ width: `${(seasonStats.goalsAgainst / Math.max(seasonStats.goalsFor + seasonStats.goalsAgainst, 1)) * 100}%` }} />
                </div>
                <div className="flex items-center gap-4 pt-1">
                  <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-yellow-400" /><span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{seasonStats.totalYellows} Yellows</span></div>
                  <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-red-600" /><span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{seasonStats.totalReds} Reds</span></div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Leaderboards */}
          <Card className="border-none shadow-xl bg-background overflow-hidden">
            <CardHeader className="bg-muted/50 border-b p-4">
              <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> Squad Leaders
              </CardTitle>
              <CardDescription className="text-[10px] font-bold uppercase tracking-tight">Based on logged match data</CardDescription>
            </CardHeader>
            <CardContent className="p-0 divide-y">
              {(
                [
                  { label: 'Top Scorer', icon: '⚽', leader: leaderboards.topScorer, unit: 'goals', color: 'text-green-600' },
                  { label: 'Most Assists', icon: '🎯', leader: leaderboards.topAssister, unit: 'assists', color: 'text-blue-600' },
                  { label: 'Most Booked', icon: '🟨', leader: leaderboards.mostBooked, unit: 'cards', color: 'text-yellow-600' },
                ] as Array<{ label: string; icon: string; leader: { name: string; value: number; photo?: string; position?: string } | null; unit: string; color: string }>
              ).map(({ label, icon, leader, unit, color }) => (
                <div key={label} className="flex items-center justify-between p-4 hover:bg-muted/20 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl shrink-0">{icon}</span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{label}</p>
                      {leader ? (
                        <div className="flex items-center gap-2 mt-0.5">
                          <Avatar className="w-6 h-6 rounded-md shrink-0">
                            <AvatarImage src={leader.photo} className="object-cover rounded-md" />
                            <AvatarFallback className="rounded-md bg-muted font-black text-[9px] text-muted-foreground uppercase">{leader.name[0]}</AvatarFallback>
                          </Avatar>
                          <p className="text-sm font-black uppercase leading-none truncate">{leader.name}</p>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground mt-0.5">No data yet</p>
                      )}
                    </div>
                  </div>
                  {leader && (
                    <div className="text-right shrink-0 ml-3">
                      <p className={`text-2xl font-black leading-none ${color}`}>{leader.value}</p>
                      <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-tighter mt-0.5">{unit}</p>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main body - stacked on mobile, side-by-side on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-5">
        <div className="lg:col-span-4 space-y-5">
          {/* Squad distribution */}
          <Card className="border-none shadow-xl bg-background overflow-hidden">
            <CardHeader className="bg-muted/50 border-b p-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-black uppercase tracking-widest">Top Squad</CardTitle>
                  <CardDescription className="text-[10px] font-bold uppercase tracking-tight">By CSI Score</CardDescription>
                </div>
                <Button variant="outline" size="sm" className="h-9 min-h-[44px] text-[10px] font-black uppercase tracking-widest">Export</Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {athletes?.slice(0, 5).sort((a, b) => extractCSI(b.compositeScoutingIndex) - extractCSI(a.compositeScoutingIndex)).map(a => (
                  <div key={a.uid} className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="w-9 h-9 rounded-xl shrink-0">
                        <AvatarImage src={a.photoUrl} alt={`${a.firstName} ${a.lastName}`} className="object-cover rounded-xl" />
                        <AvatarFallback className="rounded-xl bg-muted font-black text-muted-foreground uppercase text-xs">
                          {a.firstName[0]}{a.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-sm font-black uppercase leading-none truncate">{a.firstName} {a.lastName}</p>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">{a.position} • {a.age}y</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="text-xl font-black text-primary leading-none">{safeRenderNumber(a.compositeScoutingIndex, '--')}</p>
                      <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-tighter mt-1">CSI</p>
                    </div>
                  </div>
                ))}
                {(!athletes || athletes.length === 0) && (
                  <div className="p-8 text-center text-muted-foreground text-[10px] font-bold uppercase tracking-widest">No athletes linked yet</div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Org health */}
          <Card className="border-none shadow-xl bg-background overflow-hidden">
            <CardHeader className="bg-muted/50 border-b p-4">
              <CardTitle className="text-sm font-black uppercase tracking-widest">Organization Health</CardTitle>
              <CardDescription className="text-[10px] font-bold uppercase tracking-tight">System Integrity Score</CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                  <span>Data Freshness</span>
                  <span className="text-primary">{freshnessPercent}%</span>
                </div>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${freshnessPercent}%` }} />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                  <span>Verification Rate</span>
                  <span className="text-green-600">{Math.round((stats.verified / (stats.count || 1)) * 100)}%</span>
                </div>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-green-600" style={{ width: `${(stats.verified / (stats.count || 1)) * 100}%` }} />
                </div>
              </div>
              <div className="pt-3 border-t space-y-3">
                <div className="flex items-center gap-3">
                  <Badge className="bg-primary text-primary-foreground font-black h-5 text-[8px] px-1.5 tracking-tighter">LIVE</Badge>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Recruitment Pipeline Active</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="font-black h-5 text-[8px] px-1.5 tracking-tighter">SCAN</Badge>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Automated CSI Benchmarking</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <PerformanceAlerts athletes={athletes || []} />
        </div>
      </div>

      {/* Analytics section */}
      <SquadAnalytics athletes={athletes || []} />

      {/* Recruitment pipeline */}
      <RecruitmentPipeline connections={connections || []} athletes={athletes || []} />
    </div>
  );
}
