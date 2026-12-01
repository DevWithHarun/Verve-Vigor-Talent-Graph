'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, query, where, writeBatch } from 'firebase/firestore';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { useToast } from '@/shared/hooks/use-toast';
import { useRouter, useSearchParams } from '@/shared/utils/navigation';
import type { AthleteProfile, ClubMatch, MatchEntry, UserAccount } from '@/shared/types';
import { calculateTalentGraphScore } from '@/features/athlete';
import { useCoachClub } from '@/features/coach/pages/coach-dashboard/coach-context';
import { useCoachRoster } from '@/features/coach/pages/coach-dashboard/use-coach-roster';
import { Link } from 'wouter';
import { CalendarDays, Check, ChevronRight, Loader2, Plus, Trash2 } from 'lucide-react';

type MatchEventType = 'goal' | 'conceded' | 'yellow' | 'red' | 'substitution';

interface MatchEvent {
  id: string;
  type: MatchEventType;
  minute: number;
  athleteId?: string;
  secondAthleteId?: string;
  assistId?: string;
  goalType?: string;
  reason?: string;
}

interface ScheduledMatch extends ClubMatch {
  kickoff?: string | null;
  status?: 'scheduled' | 'played';
  isDraft?: boolean;
  bench?: ClubMatch['lineup'];
}

const EVENT_LABELS: Record<MatchEventType, string> = {
  goal: 'Goal',
  conceded: 'Goal conceded',
  yellow: 'Yellow card',
  red: 'Red card',
  substitution: 'Substitution',
};

const GOAL_TYPES = ['Open Play', 'Penalty', 'Free Kick', 'Header'];
const CARD_REASONS = ['Foul', 'Dissent', 'Time Wasting', 'Handball', 'Simulation', 'Violent Conduct'];

function playerName(athletes: AthleteProfile[], uid?: string) {
  const athlete = athletes.find(candidate => candidate.uid === uid);
  return athlete ? `${athlete.firstName} ${athlete.lastName}` : 'Unknown player';
}

function resultFromScore(goalsFor: number, goalsAgainst: number) {
  if (goalsFor > goalsAgainst) return 'W';
  if (goalsFor < goalsAgainst) return 'L';
  return 'D';
}

export default function CoachMatchEntryPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { clubId, clubName, membershipsLoaded } = useCoachClub();
  const { athletes, isLoading: rosterLoading, error: rosterError } = useCoachRoster();
  const fixtureId = searchParams.get('fixture');

  const [saving, setSaving] = useState(false);
  const [match, setMatch] = useState({
    date: new Date().toISOString().slice(0, 10),
    kickoff: '',
    opponent: '',
    venue: 'Home',
    location: '',
    competition: '',
  });
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [eventType, setEventType] = useState<MatchEventType>('goal');
  const [minute, setMinute] = useState('');
  const [athleteId, setAthleteId] = useState('');
  const [secondAthleteId, setSecondAthleteId] = useState('');
  const [assistId, setAssistId] = useState('');
  const [goalType, setGoalType] = useState(GOAL_TYPES[0]);
  const [cardReason, setCardReason] = useState(CARD_REASONS[0]);
  const [appearanceIds, setAppearanceIds] = useState<string[]>([]);
  const [minutesByPlayer, setMinutesByPlayer] = useState<Record<string, number>>({});
  const [ratingsByPlayer, setRatingsByPlayer] = useState<Record<string, number | ''>>({});
  const [manOfTheMatch, setManOfTheMatch] = useState('');

  const matchesQuery = useMemoFirebase(() => (
    firestore && clubId
      ? query(collection(firestore, 'matches'), where('clubId', '==', clubId))
      : null
  ), [firestore, clubId]);
  const { data: matches, isLoading: matchesLoading, error: matchesError } = useCollection<ScheduledMatch>(matchesQuery);

  const fixture = useMemo(
    () => (matches ?? []).find(candidate => candidate.id === fixtureId && !candidate.result && !candidate.isDraft) ?? null,
    [matches, fixtureId]
  );

  useEffect(() => {
    if (!fixture) return;
    setMatch({
      date: fixture.date,
      kickoff: fixture.kickoff ?? '',
      opponent: fixture.opponent,
      venue: fixture.venue || 'Home',
      location: fixture.location || '',
      competition: fixture.competition || '',
    });
    setAppearanceIds((fixture.lineup ?? []).map(player => player.athleteId).filter((id): id is string => !!id));
  }, [fixture]);

  const goalsFor = useMemo(
    () => events.filter(event => event.type === 'goal').length,
    [events]
  );
  const goalsAgainst = useMemo(
    () => events.filter(event => event.type === 'conceded').length,
    [events]
  );
  const result = resultFromScore(goalsFor, goalsAgainst);
  const eventParticipants = useMemo(() => {
    const participants = new Set(appearanceIds);
    for (const event of events) {
      if (event.athleteId) participants.add(event.athleteId);
      if (event.secondAthleteId) participants.add(event.secondAthleteId);
      if (event.assistId) participants.add(event.assistId);
    }
    return [...participants];
  }, [appearanceIds, events]);

  const addEvent = () => {
    const eventMinute = Number(minute);
    if (!Number.isInteger(eventMinute) || eventMinute < 1 || eventMinute > 130) {
      toast({ title: 'Enter a match minute from 1 to 130.', variant: 'destructive' });
      return;
    }
    if ((eventType === 'goal' || eventType === 'yellow' || eventType === 'red') && !athleteId) {
      toast({ title: 'Select the athlete for this event.', variant: 'destructive' });
      return;
    }
    if (eventType === 'substitution' && (!athleteId || !secondAthleteId || athleteId === secondAthleteId)) {
      toast({ title: 'Select two different athletes for the substitution.', variant: 'destructive' });
      return;
    }
    if (eventType === 'goal' && assistId && assistId === athleteId) {
      toast({ title: 'A player cannot assist their own goal.', variant: 'destructive' });
      return;
    }

    const event: MatchEvent = {
      id: `${Date.now()}-${Math.random()}`,
      type: eventType,
      minute: eventMinute,
      athleteId: athleteId || undefined,
      secondAthleteId: secondAthleteId || undefined,
      assistId: eventType === 'goal' ? assistId || undefined : undefined,
      goalType: eventType === 'goal' ? goalType : undefined,
      reason: eventType === 'yellow' || eventType === 'red' ? cardReason : undefined,
    };
    setEvents(current => [...current, event].sort((a, b) => a.minute - b.minute));
    setAppearanceIds(current => [...new Set([
      ...current,
      ...(event.athleteId ? [event.athleteId] : []),
      ...(event.secondAthleteId ? [event.secondAthleteId] : []),
      ...(event.assistId ? [event.assistId] : []),
    ])]);
    setMinute('');
    setAthleteId('');
    setSecondAthleteId('');
    setAssistId('');
  };

  const publishMatch = async () => {
    if (!firestore || !clubId || !user || !membershipsLoaded) {
      toast({ title: 'Select an active club before saving this match.', variant: 'destructive' });
      return;
    }
    if (!match.opponent.trim() || !match.date) {
      toast({ title: 'Opponent and date are required.', variant: 'destructive' });
      return;
    }
    if (fixtureId && !fixture) {
      toast({ title: 'Scheduled fixture not found. Refresh and try again.', variant: 'destructive' });
      return;
    }
    if (manOfTheMatch && !eventParticipants.includes(manOfTheMatch)) {
      toast({ title: 'Man of the Match must have an appearance recorded.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const matchRef = fixture
        ? doc(firestore, 'matches', fixture.id)
        : doc(collection(firestore, 'matches'));
      const yellowCards = events.filter(event => event.type === 'yellow').length;
      const redCards = events.filter(event => event.type === 'red').length;
      const eventData = events.map(event => ({
        type: event.type,
        minute: event.minute,
        athleteId: event.athleteId ?? null,
        athleteName: event.athleteId ? playerName(athletes, event.athleteId) : null,
        secondAthleteId: event.secondAthleteId ?? null,
        secondAthleteName: event.secondAthleteId ? playerName(athletes, event.secondAthleteId) : null,
        assistId: event.assistId ?? null,
        assistName: event.assistId ? playerName(athletes, event.assistId) : null,
        goalType: event.goalType ?? null,
        reason: event.reason ?? null,
      }));
      const matchData = {
        clubId,
        opponent: match.opponent.trim(),
        competition: match.competition.trim() || 'Friendly',
        category: 'friendly',
        date: match.date,
        kickoff: match.kickoff || null,
        venue: match.venue,
        location: match.location.trim(),
        result,
        score: `${goalsFor}-${goalsAgainst}`,
        goalsFor,
        goalsAgainst,
        cleanSheet: goalsAgainst === 0,
        failedToScore: goalsFor === 0,
        totalYellowCards: yellowCards,
        totalRedCards: redCards,
        goals: events
          .filter(event => event.type === 'goal' || event.type === 'conceded')
          .map(event => ({
            scorerId: event.type === 'goal' ? event.athleteId ?? null : null,
            scorerName: event.type === 'goal' && event.athleteId ? playerName(athletes, event.athleteId) : null,
            assisterId: event.assistId ?? null,
            assisterName: event.assistId ? playerName(athletes, event.assistId) : null,
            minute: event.minute,
            ownGoal: false,
          })),
        events: eventData,
        manOfTheMatch: manOfTheMatch || null,
        status: 'played',
        isDraft: false,
        updatedAt: now,
        ...(!fixture ? { createdAt: now } : {}),
      };

      const statsByPlayer = new Map<string, {
        goals: number; assists: number; yellowCards: number; redCards: number;
      }>();
      const statFor = (id: string) => {
        const existing = statsByPlayer.get(id);
        if (existing) return existing;
        const created = { goals: 0, assists: 0, yellowCards: 0, redCards: 0 };
        statsByPlayer.set(id, created);
        return created;
      };
      for (const event of events) {
        if (event.type === 'goal' && event.athleteId) {
          statFor(event.athleteId).goals += 1;
          if (event.assistId) statFor(event.assistId).assists += 1;
        } else if (event.type === 'yellow' && event.athleteId) {
          statFor(event.athleteId).yellowCards += 1;
        } else if (event.type === 'red' && event.athleteId) {
          statFor(event.athleteId).redCards += 1;
        }
      }

      const batch = writeBatch(firestore);
      if (fixture) batch.update(matchRef, matchData);
      else batch.set(matchRef, matchData);

      for (const id of eventParticipants) {
        const athlete = athletes.find(candidate => candidate.uid === id);
        if (!athlete) continue;
        const stats = statsByPlayer.get(id) ?? { goals: 0, assists: 0, yellowCards: 0, redCards: 0 };
        const minutes = Math.max(0, Math.min(130, minutesByPlayer[id] ?? 90));
        const rating = ratingsByPlayer[id] === '' || ratingsByPlayer[id] === undefined
          ? 0
          : Math.max(1, Math.min(10, ratingsByPlayer[id]));
        const entry: MatchEntry = {
          id: matchRef.id,
          competition: match.competition.trim() || 'Friendly',
          category: 'friendly',
          opponent: match.opponent.trim(),
          apps: 1,
          minutes,
          rating,
          goals: stats.goals,
          assists: stats.assists,
          shots: 0,
          duelsWon: 0,
          fouls: 0,
          saves: 0,
          yellowCards: stats.yellowCards,
          redCards: stats.redCards,
          cleanSheet: goalsAgainst === 0,
          manOfTheMatch: manOfTheMatch === id,
          isVerified: true,
          statsLogged: true,
          updatedAt: now,
          clubMatchId: matchRef.id,
        };
        const updatedHistory = [...(athlete.matchHistory ?? []), entry];
        const userSnap = await getDoc(doc(firestore, 'users', id));
        const userAccount = (userSnap.exists() ? userSnap.data() : {}) as UserAccount;
        const scoreUpdates = calculateTalentGraphScore(
          { ...athlete, matchHistory: updatedHistory },
          userAccount
        );
        batch.update(doc(firestore, 'athletes', id), {
          matchHistory: updatedHistory,
          ...scoreUpdates,
          updatedAt: now,
        });
        batch.set(doc(collection(firestore, 'match_confirmations')), {
          athleteId: id,
          athleteName: `${athlete.firstName} ${athlete.lastName}`,
          matchId: matchRef.id,
          clubId,
          opponent: match.opponent.trim(),
          competition: match.competition.trim() || 'Friendly',
          date: match.date,
          category: 'friendly',
          stats: {
            goals: stats.goals,
            assists: stats.assists,
            minutes,
            ...(rating ? { rating } : {}),
            yellowCards: stats.yellowCards,
            redCards: stats.redCards,
            cleanSheet: goalsAgainst === 0,
            manOfTheMatch: manOfTheMatch === id,
          },
          status: 'pending',
          enteredBy: user.uid,
          enteredByRole: 'coach',
          createdAt: now,
        });
      }

      await batch.commit();
      toast({
        title: 'Match published ✓',
        description: `${match.opponent.trim()} · ${goalsFor}-${goalsAgainst}`,
      });
      router.push('/coach-dashboard');
    } catch (error) {
      toast({
        title: 'Could not publish match',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const sortedEvents = [...events].sort((a, b) => a.minute - b.minute);
  const resultLabel = result === 'W' ? 'Win' : result === 'L' ? 'Loss' : 'Draw';
  const isLoading = !membershipsLoaded || rosterLoading || matchesLoading;
  const eventPlayers = eventParticipants
    .map(id => athletes.find(athlete => athlete.uid === id))
    .filter((athlete): athlete is AthleteProfile => !!athlete);

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#08806B]">Match record</p>
          <h1 className="text-2xl font-black tracking-tight">Log match</h1>
        </div>
        <Link href="/coach-dashboard/schedule" className="inline-flex items-center gap-1 text-xs font-extrabold text-[#08806B]">
          <CalendarDays className="h-4 w-4" /> Schedule
        </Link>
      </header>

      {rosterError && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Could not load this club's squad: {rosterError.message}
        </div>
      )}
      {matchesError && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Could not load club matches: {matchesError.message}
        </div>
      )}
      {isLoading && (
        <div className="coach-dashboard-panel flex items-center justify-center gap-2 p-4 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[#08806B]" /> Loading club data…
        </div>
      )}
      {fixtureId && !matchesLoading && !fixture && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          This scheduled fixture is no longer available. You can still enter the match details manually.
        </div>
      )}

      <section className="coach-dashboard-panel space-y-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="match-date">Date</Label>
            <Input id="match-date" type="date" value={match.date} onChange={event => setMatch(current => ({ ...current, date: event.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="match-time">Kickoff</Label>
            <Input id="match-time" type="time" value={match.kickoff} onChange={event => setMatch(current => ({ ...current, kickoff: event.target.value }))} />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="opponent">Opponent</Label>
          <Input id="opponent" value={match.opponent} placeholder="e.g. Gor Mahia FC" onChange={event => setMatch(current => ({ ...current, opponent: event.target.value }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="match-venue">Venue</Label>
            <select id="match-venue" value={match.venue} onChange={event => setMatch(current => ({ ...current, venue: event.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {['Home', 'Away', 'Neutral'].map(venue => <option key={venue}>{venue}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="match-competition">Competition</Label>
            <Input id="match-competition" value={match.competition} placeholder="Friendly" onChange={event => setMatch(current => ({ ...current, competition: event.target.value }))} />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="match-location">Ground / location</Label>
          <Input id="match-location" value={match.location} placeholder="Stadium or pitch" onChange={event => setMatch(current => ({ ...current, location: event.target.value }))} />
        </div>
      </section>

      <section className="coach-dashboard-panel p-4 text-center">
        <p className="coach-dashboard-muted text-xs font-bold">{clubName || 'Your club'} vs {match.opponent || 'Opponent'}</p>
        <div className="my-1 text-4xl font-black tabular-nums">{goalsFor} – {goalsAgainst}</div>
        <span className="rounded-full bg-[#E6F7F3] px-3 py-1 text-xs font-black text-[#08806B]">{resultLabel}</span>
        <p className="coach-dashboard-muted mt-2 text-xs">
          Score, result, and clean sheet are calculated from the match events below.
        </p>
        <p className="mt-1 text-xs font-bold text-[#08806B]">Clean sheet: {goalsAgainst === 0 ? 'Yes' : 'No'}</p>
      </section>

      <section className="coach-dashboard-panel space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black">Match events</h2>
          <span className="coach-dashboard-muted text-xs">{sortedEvents.length} logged</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="event-type">Event</Label>
            <select id="event-type" value={eventType} onChange={event => setEventType(event.target.value as MatchEventType)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {Object.entries(EVENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="event-minute">Minute</Label>
            <Input id="event-minute" type="number" min={1} max={130} value={minute} placeholder="e.g. 57" onChange={event => setMinute(event.target.value)} />
          </div>
        </div>

        {(eventType === 'goal' || eventType === 'yellow' || eventType === 'red' || eventType === 'substitution') && (
          <div className="space-y-1">
            <Label htmlFor="event-player">{eventType === 'substitution' ? 'Player off' : eventType === 'goal' ? 'Scorer' : 'Player'}</Label>
            <select id="event-player" value={athleteId} onChange={event => setAthleteId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="">Select squad athlete</option>
              {eventPlayers.map(athlete => <option key={athlete.uid} value={athlete.uid}>{athlete.firstName} {athlete.lastName}</option>)}
            </select>
          </div>
        )}
        {eventType === 'goal' && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="assist-player">Assist (optional)</Label>
              <select id="assist-player" value={assistId} onChange={event => setAssistId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">No assist</option>
                {athletes.map(athlete => <option key={athlete.uid} value={athlete.uid}>{athlete.firstName} {athlete.lastName}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="goal-type">Goal type</Label>
              <select id="goal-type" value={goalType} onChange={event => setGoalType(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                {GOAL_TYPES.map(type => <option key={type}>{type}</option>)}
              </select>
            </div>
          </div>
        )}
        {eventType === 'substitution' && (
          <div className="space-y-1">
            <Label htmlFor="event-player-on">Player on</Label>
            <select id="event-player-on" value={secondAthleteId} onChange={event => setSecondAthleteId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="">Select incoming athlete</option>
              {athletes.filter(athlete => athlete.uid !== athleteId).map(athlete => <option key={athlete.uid} value={athlete.uid}>{athlete.firstName} {athlete.lastName}</option>)}
            </select>
          </div>
        )}
        {(eventType === 'yellow' || eventType === 'red') && (
          <div className="space-y-1">
            <Label htmlFor="card-reason">Reason</Label>
            <select id="card-reason" value={cardReason} onChange={event => setCardReason(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {CARD_REASONS.map(reason => <option key={reason}>{reason}</option>)}
            </select>
          </div>
        )}
        <Button onClick={addEvent} disabled={rosterLoading || athletes.length === 0} className="w-full gap-2">
          <Plus className="h-4 w-4" /> Add event
        </Button>

        {sortedEvents.length === 0 ? (
          <div className="coach-dashboard-muted rounded-xl border border-dashed p-4 text-center text-sm">
            No events yet. Add goals, conceded goals, cards, and substitutions.
          </div>
        ) : (
          <div className="space-y-2">
            {sortedEvents.map(event => (
              <div key={event.id} className="flex items-center gap-3 rounded-xl border border-[#CBD5E1] p-3">
                <b className="w-10 shrink-0 text-sm">{event.minute}′</b>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">{EVENT_LABELS[event.type]}</p>
                  <p className="coach-dashboard-muted truncate text-xs">
                    {event.type === 'conceded'
                      ? 'Opponent'
                      : event.type === 'substitution'
                        ? `${playerName(athletes, event.athleteId)} → ${playerName(athletes, event.secondAthleteId)}`
                        : `${playerName(athletes, event.athleteId)}${event.assistId ? ` · assist ${playerName(athletes, event.assistId)}` : ''}`}
                  </p>
                </div>
                <Button aria-label={`Remove ${EVENT_LABELS[event.type]} at ${event.minute} minutes`} variant="ghost" size="icon" onClick={() => setEvents(current => current.filter(item => item.id !== event.id))}>
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="coach-dashboard-panel space-y-3 p-4">
        <div>
          <h2 className="font-black">Squad appearances</h2>
          <p className="coach-dashboard-muted text-xs">Mark who played so player availability and match history use the same squad.</p>
        </div>
        {athletes.length === 0 ? (
          <p className="coach-dashboard-muted text-sm">No athletes are linked to this club yet.</p>
        ) : (
          <div className="space-y-2">
            {athletes.map(athlete => {
              const isSelected = appearanceIds.includes(athlete.uid);
              return (
                <div key={athlete.uid} className="rounded-xl border border-[#CBD5E1] p-3">
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={event => setAppearanceIds(current => event.target.checked
                        ? [...new Set([...current, athlete.uid])]
                        : current.filter(id => id !== athlete.uid))}
                      className="h-4 w-4 accent-[#08806B]"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{athlete.firstName} {athlete.lastName}</span>
                    <span className="coach-dashboard-muted text-xs">{athlete.position || '—'}</span>
                  </label>
                  {isSelected && (
                    <div className="mt-3 grid grid-cols-2 gap-3 pl-7">
                      <div className="space-y-1">
                        <Label htmlFor={`minutes-${athlete.uid}`}>Minutes</Label>
                        <Input id={`minutes-${athlete.uid}`} type="number" min={0} max={130} value={minutesByPlayer[athlete.uid] ?? 90} onChange={event => setMinutesByPlayer(current => ({ ...current, [athlete.uid]: Number(event.target.value) || 0 }))} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`rating-${athlete.uid}`}>Rating (optional)</Label>
                        <Input id={`rating-${athlete.uid}`} type="number" min={1} max={10} value={ratingsByPlayer[athlete.uid] ?? ''} placeholder="—" onChange={event => setRatingsByPlayer(current => ({ ...current, [athlete.uid]: event.target.value ? Number(event.target.value) : '' }))} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor="man-of-the-match">Man of the Match (optional)</Label>
          <select id="man-of-the-match" value={manOfTheMatch} onChange={event => setManOfTheMatch(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Not selected</option>
            {athletes.map(athlete => <option key={athlete.uid} value={athlete.uid}>{athlete.firstName} {athlete.lastName}</option>)}
          </select>
        </div>
      </section>

      <Button onClick={publishMatch} disabled={saving || isLoading || !clubId} className="h-12 w-full gap-2 text-base font-black">
        {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Check className="h-5 w-5" /> Publish result</>}
      </Button>
      {fixture && (
        <p className="coach-dashboard-muted flex items-center justify-center gap-1 text-center text-xs">
          This updates the scheduled fixture instead of creating a duplicate. <ChevronRight className="h-3 w-3" />
        </p>
      )}
    </div>
  );
}
