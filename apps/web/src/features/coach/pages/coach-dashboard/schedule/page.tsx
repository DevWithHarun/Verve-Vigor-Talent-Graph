'use client';

import { useState, useMemo, useEffect } from 'react';
import { SendNotificationDialog, type NotificationEvent } from '@/features/coach/components/send-notification-dialog';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import { collection, query, where, addDoc, doc, updateDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Badge } from '@/shared/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/shared/ui/dialog';
import { Calendar, Plus, ChevronLeft, ChevronRight, Loader2, Trophy, Dumbbell, Clock, MapPin, CheckCircle2 } from 'lucide-react';
import type { AthleteProfile, ClubMatch, MatchLineupPlayer } from '@/shared/types';
import { useCoachClub } from '@/features/coach/pages/coach-dashboard/coach-context';
import { useCoachRoster } from '@/features/coach/pages/coach-dashboard/use-coach-roster';
import { useToast } from '@/shared/hooks/use-toast';
import { Link } from 'wouter';
import {
  format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval,
  isSameMonth, isSameDay, isToday, addMonths, subMonths, getDay
} from 'date-fns';

function cn(...c: (string | boolean | undefined)[]) { return c.filter(Boolean).join(' '); }

type EventType = 'match' | 'training' | 'other';

interface ScheduleEvent {
  id: string;
  clubId: string;
  title: string;
  date: string;
  time?: string;
  type: EventType;
  location?: string;
  notes?: string;
  createdAt: string;
  matchId?: string;
  kickoff?: string;
  result?: string;
  lineup?: MatchLineupPlayer[];
  bench?: MatchLineupPlayer[];
  formation?: string;
}

const FORMATIONS = ['4-4-2', '4-3-3', '3-5-2'];

const EVENT_COLORS: Record<EventType, string> = {
  match: 'bg-[#00C853]/20 text-[#00C853] border-[#00C853]/30',
  training: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  other: 'bg-[#94A3B8]/20 text-[#94A3B8] border-[#94A3B8]/30',
};

const EVENT_DOT: Record<EventType, string> = {
  match: 'bg-[#00C853]',
  training: 'bg-blue-400',
  other: 'bg-[#94A3B8]',
};

export default function CoachSchedulePage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '', date: new Date().toISOString().slice(0, 10),
    time: '', type: 'match' as EventType, location: '', notes: '', announce: true,
  });
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyEvent, setNotifyEvent] = useState<NotificationEvent | null>(null);
  const [notifyAthletes, setNotifyAthletes] = useState<AthleteProfile[]>([]);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [lineupOpen, setLineupOpen] = useState(false);
  const [lineupMatchId, setLineupMatchId] = useState<string | null>(null);
  const [lineupFormation, setLineupFormation] = useState('4-4-2');
  const [starterIds, setStarterIds] = useState<string[]>([]);
  const [benchIds, setBenchIds] = useState<string[]>([]);
  const [lineupSaving, setLineupSaving] = useState(false);

  const { clubId, clubName } = useCoachClub();
  const { athletes, isLoading: rosterLoading, error: rosterError } = useCoachRoster();

  const eventsQuery = useMemoFirebase(() => (
    firestore && clubId ? query(collection(firestore, 'schedule_events'), where('clubId', '==', clubId)) : null
  ), [firestore, clubId]);
  const { data: events, isLoading } = useCollection<ScheduleEvent>(eventsQuery);

  const matchesQuery = useMemoFirebase(() => (
    firestore && clubId ? query(collection(firestore, 'matches'), where('clubId', '==', clubId)) : null
  ), [firestore, clubId]);
  const { data: matches, isLoading: matchesLoading } = useCollection<ClubMatch>(matchesQuery);

  useEffect(() => {
    user?.getIdToken().then(setIdToken);
  }, [user]);

  // Combine matches + custom events
  const allEvents = useMemo(() => {
    const matchEvents: ScheduleEvent[] = (matches ?? [])
      .filter(match => !(match as ClubMatch & { isDraft?: boolean }).isDraft)
      .map(m => {
        const scheduled = m as ClubMatch & {
          kickoff?: string;
          bench?: MatchLineupPlayer[];
          formation?: string;
        };
        return {
          id: `match-${m.id}`,
          clubId: clubId ?? '',
          title: `vs ${m.opponent}`,
          date: m.date,
          time: scheduled.kickoff,
          type: 'match' as EventType,
          location: m.location || m.venue,
          notes: m.competition,
          createdAt: m.createdAt,
          matchId: m.id,
          result: m.result,
          lineup: m.lineup,
          bench: scheduled.bench,
          formation: scheduled.formation,
        };
      });
    return [...matchEvents, ...(events ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  }, [matches, events, clubId]);

  const calendarDays = useMemo(() => {
    const start = startOfMonth(viewDate);
    const end = endOfMonth(viewDate);
    return eachDayOfInterval({ start, end });
  }, [viewDate]);

  const getEventsForDay = (day: Date) =>
    allEvents.filter(e => {
      try { return isSameDay(parseISO(e.date), day); } catch { return false; }
    });

  const selectedDayEvents = selectedDay ? getEventsForDay(selectedDay) : [];

  const upcomingEvents = useMemo(() => {
    const now = new Date().toISOString().slice(0, 10);
    return allEvents.filter(e => e.date >= now).slice(0, 5);
  }, [allEvents]);

  const handleCreate = async () => {
    const title = form.title.trim();
    if (!firestore || !clubId || !title || !form.date) {
      toast({ title: form.type === 'match' ? 'Opponent and date are required.' : 'Title and date are required.', variant: 'destructive' });
      return;
    }
    if (form.announce && (rosterLoading || rosterError)) {
      toast({
        title: 'Could not load this club’s squad',
        description: rosterError?.message ?? 'Wait for the squad to finish loading, then try again.',
        variant: 'destructive',
      });
      return;
    }
    setSaving(true);
    try {
      const createdAt = new Date().toISOString();
      if (form.type === 'match') {
        await addDoc(collection(firestore, 'matches'), {
          clubId,
          opponent: title,
          competition: form.notes.trim() || 'Friendly',
          category: 'friendly',
          date: form.date,
          kickoff: form.time || null,
          location: form.location.trim(),
          venue: form.location.trim(),
          status: 'scheduled',
          isDraft: false,
          createdAt,
        });
      } else {
        await addDoc(collection(firestore, 'schedule_events'), {
          clubId, title, date: form.date, time: form.time,
          type: form.type, location: form.location.trim(), notes: form.notes.trim(),
          createdAt,
        });
      }

      toast({ title: form.type === 'match' ? 'Fixture scheduled ✓' : 'Event added ✓' });
      const notifType = form.type === 'training' ? 'training' : form.type === 'match' ? 'match' : 'general';
      if (form.announce && !rosterLoading && !rosterError) {
        setNotifyAthletes(athletes);
        setNotifyEvent({
          type: notifType as NotificationEvent['type'],
          title: form.type === 'match' ? `Upcoming match vs ${title}` : title,
          date: form.date,
          time: form.time,
          venue: form.location,
          notes: form.type === 'match' ? `Upcoming fixture against ${title}. ${form.notes.trim()}`.trim() : form.notes,
        });
        setNotifyOpen(true);
      } else if (form.announce) {
        toast({
          title: 'Event saved, but the squad could not be notified',
          description: rosterError?.message ?? 'Wait for the club squad to finish loading, then try again.',
          variant: 'destructive',
        });
      }
      setShowCreate(false);
      setForm({ title: '', date: new Date().toISOString().slice(0, 10), time: '', type: 'match', location: '', notes: '', announce: true });
    } catch (error) {
      toast({
        title: 'Could not schedule event',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const openLineup = (event: ScheduleEvent) => {
    if (!event.matchId) return;
    setLineupMatchId(event.matchId);
    setLineupFormation(event.formation || '4-4-2');
    setStarterIds((event.lineup ?? []).map(player => player.athleteId).filter((id): id is string => !!id));
    setBenchIds((event.bench ?? []).map(player => player.athleteId).filter((id): id is string => !!id));
    setLineupOpen(true);
  };

  const saveLineup = async () => {
    if (!firestore || !lineupMatchId) return;
    if (starterIds.length !== 11) {
      toast({ title: 'Choose exactly 11 starters.', variant: 'destructive' });
      return;
    }

    const match = matches?.find(candidate => candidate.id === lineupMatchId);
    if (!match) {
      toast({ title: 'Scheduled match not found. Refresh and try again.', variant: 'destructive' });
      return;
    }

    const toLineupPlayer = (id: string): MatchLineupPlayer | null => {
      const athlete = athletes.find(candidate => candidate.uid === id);
      return athlete ? {
        athleteId: athlete.uid,
        name: `${athlete.firstName} ${athlete.lastName}`,
        position: athlete.position ?? '',
        jerseyNumber: athlete.jerseyNumber,
      } : null;
    };
    const lineup = starterIds.map(toLineupPlayer).filter((player): player is MatchLineupPlayer => !!player);
    const bench = benchIds.map(toLineupPlayer).filter((player): player is MatchLineupPlayer => !!player);
    if (lineup.length !== 11 || bench.length !== benchIds.length) {
      toast({ title: 'One or more selected athletes are no longer in this club’s squad.', variant: 'destructive' });
      return;
    }

    setLineupSaving(true);
    try {
      await updateDoc(doc(firestore, 'matches', lineupMatchId), {
        lineup,
        bench,
        formation: lineupFormation,
        lineupSavedAt: new Date().toISOString(),
      });
      setNotifyAthletes(athletes.filter(athlete => starterIds.includes(athlete.uid)));
      setNotifyEvent({
        type: 'match',
        title: `Starting lineup vs ${match.opponent}`,
        date: match.date,
        time: (match as ClubMatch & { kickoff?: string }).kickoff,
        venue: match.location || match.venue,
        notes: `You are named in the starting XI for ${clubName || 'your club'} vs ${match.opponent}.`,
      });
      setLineupOpen(false);
      setNotifyOpen(true);
      toast({ title: 'Lineup saved ✓', description: 'You can now notify the starting 11.' });
    } catch (error) {
      toast({
        title: 'Could not save lineup',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLineupSaving(false);
    }
  };

  // First day of week offset (Mon=0)
  const firstDayOffset = (getDay(calendarDays[0]) + 6) % 7;

  return (
    <div className="space-y-5">
      {rosterError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          Could not load this club's squad: {rosterError.message}
        </div>
      )}
      {notifyEvent && (
        <SendNotificationDialog
          open={notifyOpen}
          onClose={() => setNotifyOpen(false)}
          event={notifyEvent}
          clubId={clubId ?? ''}
          clubName={clubName || 'Club'}
          coachName={user?.displayName ?? 'Coach'}
          userToken={idToken}
          athletes={notifyAthletes}
        />
      )}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white uppercase">Schedule</h1>
          <p className="text-[#94A3B8] text-[11px] font-bold uppercase tracking-widest mt-0.5">
            Matches · Training · Events
          </p>
        </div>
        <Button
          onClick={() => setShowCreate(true)}
          className="bg-[#00C853] hover:bg-[#00C853]/90 text-black font-black text-xs uppercase gap-2"
        >
          <Plus className="h-4 w-4" /> Add Event
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Calendar */}
        <div className="lg:col-span-2 space-y-3">
          <Card className="border border-[#1E293B] bg-[#111827]">
            <CardHeader className="p-4 pb-0">
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost" size="icon"
                  onClick={() => setViewDate(d => subMonths(d, 1))}
                  className="h-8 w-8 text-[#94A3B8] hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <h2 className="text-sm font-black text-white uppercase tracking-wide">
                  {format(viewDate, 'MMMM yyyy')}
                </h2>
                <Button
                  variant="ghost" size="icon"
                  onClick={() => setViewDate(d => addMonths(d, 1))}
                  className="h-8 w-8 text-[#94A3B8] hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              {/* Day headers */}
              <div className="grid grid-cols-7 mb-2">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
                  <div key={d} className="text-center text-[9px] font-black text-[#94A3B8] uppercase py-1">{d}</div>
                ))}
              </div>
              {/* Days grid */}
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstDayOffset }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}
                {calendarDays.map(day => {
                  const dayEvents = getEventsForDay(day);
                  const isSelected = selectedDay && isSameDay(day, selectedDay);
                  const today = isToday(day);
                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => setSelectedDay(prev => prev && isSameDay(prev, day) ? null : day)}
                      className={cn(
                        'relative flex flex-col items-center p-1 rounded-lg min-h-[44px] transition-all border',
                        isSelected ? 'bg-[#00C853]/20 border-[#00C853]/50' : today ? 'border-[#00C853]/30 bg-[#00C853]/5' : 'border-transparent hover:bg-[#1C2333] hover:border-[#1E293B]'
                      )}
                    >
                      <span className={cn(
                        'text-[11px] font-black',
                        today ? 'text-[#00C853]' : isSelected ? 'text-[#00C853]' : 'text-white'
                      )}>
                        {format(day, 'd')}
                      </span>
                      {dayEvents.length > 0 && (
                        <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                          {dayEvents.slice(0, 3).map(e => (
                            <span key={e.id} className={cn('h-1.5 w-1.5 rounded-full', EVENT_DOT[e.type])} />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected day events */}
              {selectedDay && (
                <div className="mt-4 pt-4 border-t border-[#1E293B] space-y-2">
                  <p className="text-[10px] font-black text-[#94A3B8] uppercase tracking-widest">
                    {format(selectedDay, 'EEEE, d MMMM')}
                  </p>
                  {selectedDayEvents.length === 0 ? (
                    <p className="text-[#94A3B8] text-sm">No events</p>
                  ) : (
                    selectedDayEvents.map(e => (
                      <div key={e.id} className={cn('flex items-center gap-3 p-3 rounded-xl border', EVENT_COLORS[e.type])}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-white">{e.title}</p>
                          {e.notes && <p className="text-[9px] text-[#94A3B8] uppercase font-bold">{e.notes}</p>}
                          {e.location && (
                            <p className="text-[9px] text-[#94A3B8] flex items-center gap-1 mt-0.5">
                              <MapPin className="h-2.5 w-2.5" />{e.location}
                            </p>
                          )}
                        </div>
                        <Badge className={cn('font-black text-[8px] border shrink-0', EVENT_COLORS[e.type])}>
                          {e.type}
                        </Badge>
                        {e.matchId && !e.result && (
                          <div className="flex shrink-0 items-center gap-2">
                            <Button size="sm" variant="outline" onClick={() => openLineup(e)}>
                              {e.lineup?.length ? 'Edit lineup' : 'Set lineup'}
                            </Button>
                            <Link
                              href={`/coach-dashboard/match-entry?fixture=${encodeURIComponent(e.matchId)}`}
                              className="text-[10px] font-black uppercase text-[#00C853] underline underline-offset-2"
                            >
                              Log result
                            </Link>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Legend */}
          <div className="flex gap-4">
            {Object.entries(EVENT_DOT).map(([type, color]) => (
              <div key={type} className="flex items-center gap-1.5">
                <span className={cn('h-2.5 w-2.5 rounded-full', color)} />
                <span className="text-[9px] font-black text-[#94A3B8] uppercase tracking-wide capitalize">{type}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming strip */}
        <div className="space-y-3">
          <Card className="border border-[#1E293B] bg-[#111827]">
            <CardHeader className="p-4 pb-0">
              <CardTitle className="text-[11px] font-black text-[#94A3B8] uppercase tracking-widest flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#00C853]" /> Upcoming
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {isLoading || matchesLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#00C853] mx-auto" />
              ) : upcomingEvents.length === 0 ? (
                <p className="text-[#94A3B8] text-sm text-center py-4">No upcoming events</p>
              ) : (
                upcomingEvents.map(e => (
                  <div key={e.id} className="flex gap-3 items-start">
                    <div className={cn('mt-0.5 h-2 w-2 rounded-full shrink-0', EVENT_DOT[e.type])} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black text-white truncate">{e.title}</p>
                      <p className="text-[9px] font-bold text-[#94A3B8]">
                        {(() => { try { return format(parseISO(e.date), 'EEE dd MMM'); } catch { return e.date; } })()}
                        {e.time ? ` · ${e.time}` : ''}
                      </p>
                    </div>
                    {e.matchId && !e.result && (
                      <div className="flex shrink-0 items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => openLineup(e)}>
                          {e.lineup?.length ? 'Edit lineup' : 'Lineup'}
                        </Button>
                        <Link
                          href={`/coach-dashboard/match-entry?fixture=${encodeURIComponent(e.matchId)}`}
                          className="text-[10px] font-black uppercase text-[#00C853] underline underline-offset-2"
                        >
                          Result
                        </Link>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Monthly summary */}
          <Card className="border border-[#1E293B] bg-[#111827]">
            <CardHeader className="p-4 pb-0">
              <CardTitle className="text-[11px] font-black text-[#94A3B8] uppercase tracking-widest">
                This Month
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {(['match', 'training', 'other'] as EventType[]).map(type => {
                const count = allEvents.filter(e => {
                  if (e.type !== type) return false;
                  try {
                    const d = parseISO(e.date);
                    return isSameMonth(d, viewDate);
                  } catch { return false; }
                }).length;
                const Icon = type === 'match' ? Trophy : type === 'training' ? Dumbbell : Clock;
                return (
                  <div key={type} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className={cn('h-4 w-4', type === 'match' ? 'text-[#00C853]' : type === 'training' ? 'text-blue-400' : 'text-[#94A3B8]')} />
                      <span className="text-sm font-bold text-white capitalize">{type}es</span>
                    </div>
                    <span className="text-sm font-black text-white">{count}</span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Event Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-[#111827] border border-[#1E293B] text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="font-black uppercase tracking-wide">Add Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-[10px] font-black text-[#94A3B8] uppercase">
                {form.type === 'match' ? 'Opponent *' : 'Title *'}
              </Label>
              <Input
                placeholder={form.type === 'match' ? 'e.g. Gor Mahia FC' : 'Event title...'}
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                className="bg-[#1C2333] border-[#1E293B] text-white placeholder:text-[#94A3B8] focus:border-[#00C853]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] font-black text-[#94A3B8] uppercase">Date</Label>
                <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  className="bg-[#1C2333] border-[#1E293B] text-white focus:border-[#00C853]" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-black text-[#94A3B8] uppercase">
                  {form.type === 'match' ? 'Kickoff' : 'Time'}
                </Label>
                <Input type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
                  className="bg-[#1C2333] border-[#1E293B] text-white focus:border-[#00C853]" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-black text-[#94A3B8] uppercase">Type</Label>
              <div className="flex gap-2">
                {(['match', 'training', 'other'] as EventType[]).map(t => (
                  <button
                    key={t}
                    onClick={() => setForm(f => ({ ...f, type: t }))}
                    className={cn(
                      'flex-1 py-2 rounded-xl text-[10px] font-black uppercase border transition-all',
                      form.type === t
                        ? t === 'match' ? 'bg-[#00C853]/20 text-[#00C853] border-[#00C853]/50' : t === 'training' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'bg-[#94A3B8]/20 text-[#94A3B8] border-[#94A3B8]/30'
                        : 'border-[#1E293B] text-[#94A3B8] hover:border-[#94A3B8]'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-black text-[#94A3B8] uppercase">Venue / Location</Label>
              <Input placeholder="e.g. Kasarani Stadium" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                className="bg-[#1C2333] border-[#1E293B] text-white placeholder:text-[#94A3B8] focus:border-[#00C853]" />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] font-black text-[#94A3B8] uppercase">
                {form.type === 'match' ? 'Competition' : 'Notes'}
              </Label>
              <Input
                placeholder={form.type === 'match' ? 'Friendly' : 'Optional details'}
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                className="bg-[#1C2333] border-[#1E293B] text-white placeholder:text-[#94A3B8] focus:border-[#00C853]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#94A3B8]">
              <input
                type="checkbox"
                checked={form.announce}
                onChange={e => setForm(f => ({ ...f, announce: e.target.checked }))}
                className="accent-[#00C853]"
              />
              Announce to the squad
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="border-[#1E293B] text-[#94A3B8] font-black text-[10px] uppercase">Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !form.title.trim()}
              className="bg-[#00C853] hover:bg-[#00C853]/90 text-black font-black text-[10px] uppercase gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Save Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={lineupOpen} onOpenChange={setLineupOpen}>
        <DialogContent className="max-w-lg bg-[#111827] border border-[#1E293B] text-white">
          <DialogHeader>
            <DialogTitle className="font-black uppercase tracking-wide">
              Set match lineup
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-[10px] font-black text-[#94A3B8] uppercase">Formation</Label>
              <Select value={lineupFormation} onValueChange={setLineupFormation}>
                <SelectTrigger className="bg-[#1C2333] border-[#1E293B] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1C2333] border-[#1E293B]">
                  {FORMATIONS.map(formation => (
                    <SelectItem key={formation} value={formation} className="text-white">{formation}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-black uppercase text-[#94A3B8]">
                <span>Starting XI</span><span>{starterIds.length}/11</span>
              </div>
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-[#1E293B] p-2">
                {athletes.map(athlete => (
                  <label key={athlete.uid} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[#1C2333]">
                    <input
                      type="checkbox"
                      checked={starterIds.includes(athlete.uid)}
                      disabled={!starterIds.includes(athlete.uid) && starterIds.length >= 11}
                      onChange={event => {
                        if (event.target.checked) {
                          setStarterIds(current => [...current, athlete.uid]);
                          setBenchIds(current => current.filter(id => id !== athlete.uid));
                        } else {
                          setStarterIds(current => current.filter(id => id !== athlete.uid));
                        }
                      }}
                      className="accent-[#00C853]"
                    />
                    <span className="min-w-0 flex-1 truncate">{athlete.firstName} {athlete.lastName}</span>
                    <span className="text-[10px] text-[#94A3B8]">{athlete.position || '—'}</span>
                  </label>
                ))}
                {athletes.length === 0 && <p className="p-3 text-sm text-[#94A3B8]">No athletes in this club's squad.</p>}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-black uppercase text-[#94A3B8]">
                <span>Bench</span><span>{benchIds.length}/7</span>
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-[#1E293B] p-2">
                {athletes.filter(athlete => !starterIds.includes(athlete.uid)).map(athlete => (
                  <label key={athlete.uid} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[#1C2333]">
                    <input
                      type="checkbox"
                      checked={benchIds.includes(athlete.uid)}
                      disabled={!benchIds.includes(athlete.uid) && benchIds.length >= 7}
                      onChange={event => setBenchIds(current => event.target.checked
                        ? [...current, athlete.uid]
                        : current.filter(id => id !== athlete.uid))}
                      className="accent-[#00C853]"
                    />
                    <span className="min-w-0 flex-1 truncate">{athlete.firstName} {athlete.lastName}</span>
                    <span className="text-[10px] text-[#94A3B8]">{athlete.position || '—'}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLineupOpen(false)} className="border-[#1E293B] text-[#94A3B8]">
              Cancel
            </Button>
            <Button onClick={saveLineup} disabled={lineupSaving || rosterLoading || starterIds.length !== 11}
              className="bg-[#00C853] hover:bg-[#00C853]/90 text-black font-black uppercase">
              {lineupSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save lineup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
