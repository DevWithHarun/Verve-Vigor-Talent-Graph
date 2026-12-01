'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, query, where, writeBatch } from 'firebase/firestore';
import { useFirestore, useCollection, useMemoFirebase } from '@/integrations/firebase';
import type { AthleteProfile } from '@/shared/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { useToast } from '@/shared/hooks/use-toast';

export type ReadinessGroup = 'available' | 'doubtful' | 'injured' | 'suspended';
export type PlayerAvailability = 'available' | 'doubtful' | 'injured' | 'suspended';

interface AvailabilityRecord {
  id: string;
  athleteId: string;
  status: PlayerAvailability;
  weekStart: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubId: string;
  weekStart: string;
  readinessGroup: ReadinessGroup | null;
  players: AthleteProfile[];
}

const GROUP_LABELS: Record<ReadinessGroup, string> = {
  available: 'Ready',
  doubtful: 'Watch',
  injured: 'At risk',
  suspended: 'High risk',
};

const AVAILABILITY_LABELS: Record<PlayerAvailability, string> = {
  available: 'Available',
  doubtful: 'Doubtful',
  injured: 'Injured',
  suspended: 'Suspended',
};

export function WeeklyAvailabilityDialog({
  open,
  onOpenChange,
  clubId,
  weekStart,
  readinessGroup,
  players,
}: Props) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [draftStatuses, setDraftStatuses] = useState<Record<string, PlayerAvailability>>({});
  const [saving, setSaving] = useState(false);

  const availabilityQuery = useMemoFirebase(() => (
    firestore && clubId
      ? query(
          collection(firestore, 'clubs', clubId, 'weekly_availability'),
          where('weekStart', '==', weekStart)
        )
      : null
  ), [firestore, clubId, weekStart]);
  const { data: savedRecords, isLoading } = useCollection<AvailabilityRecord>(availabilityQuery);

  const savedStatuses = useMemo(
    () => Object.fromEntries((savedRecords ?? []).map(record => [record.athleteId, record.status])),
    [savedRecords]
  );
  const visiblePlayers = useMemo(
    () => [...players].sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)),
    [players]
  );

  useEffect(() => {
    if (!open || !savedRecords) return;
    setDraftStatuses(Object.fromEntries(
      visiblePlayers.map(player => [player.uid, savedStatuses[player.uid] || 'available'])
    ));
  }, [open, savedRecords, savedStatuses, visiblePlayers]);

  const handlePublish = async () => {
    if (!firestore || !clubId || !readinessGroup || !visiblePlayers.length) return;
    setSaving(true);
    try {
      const batch = writeBatch(firestore);
      const now = new Date().toISOString();
      visiblePlayers.forEach(player => {
        batch.set(doc(firestore, 'clubs', clubId, 'weekly_availability', `${weekStart}_${player.uid}`), {
          athleteId: player.uid,
          athleteName: `${player.firstName} ${player.lastName}`.trim(),
          team: player.team || null,
          readinessGroup,
          status: draftStatuses[player.uid] || 'available',
          weekStart,
          updatedAt: now,
        });
      });
      await batch.commit();
      toast({
        title: 'Availability published',
        description: `Updated ${visiblePlayers.length} player${visiblePlayers.length === 1 ? '' : 's'} for this week.`,
      });
      onOpenChange(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Could not publish availability',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!firestore || !clubId || !visiblePlayers.length) return;
    setSaving(true);
    try {
      const batch = writeBatch(firestore);
      visiblePlayers.forEach(player => {
        batch.delete(doc(firestore, 'clubs', clubId, 'weekly_availability', `${weekStart}_${player.uid}`));
      });
      await batch.commit();
      toast({
        title: 'Availability removed',
        description: `Cleared this week's availability for ${visiblePlayers.length} player${visiblePlayers.length === 1 ? '' : 's'}.`,
      });
      onOpenChange(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Could not remove availability',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const initials = (player: AthleteProfile) => (
    `${player.firstName?.[0] ?? ''}${player.lastName?.[0] ?? ''}`.toUpperCase() || '?'
  );

  return (
    <Dialog open={open} onOpenChange={nextOpen => !saving && onOpenChange(nextOpen)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-extrabold">Edit {readinessGroup ? GROUP_LABELS[readinessGroup] : 'squad'} availability</DialogTitle>
          <DialogDescription>Set who can play this week. Changes are saved for the selected players in this readiness group.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-1">
          {isLoading ? (
            <div className="flex h-24 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-[#08806B]" /></div>
          ) : visiblePlayers.length ? (
            visiblePlayers.map(player => (
              <div key={player.uid} className="flex items-center gap-3 rounded-xl border border-[#E3EAEF] bg-white p-3">
                <Avatar className="h-9 w-9 rounded-xl">
                  <AvatarImage src={player.photoUrl} alt={`${player.firstName} ${player.lastName}`} />
                  <AvatarFallback className="rounded-xl bg-[#E6F7F3] text-xs font-extrabold text-[#08806B]">{initials(player)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{player.firstName} {player.lastName}</p>
                  <p className="text-xs text-[#5B6B7A]">{player.position || 'Position not set'}{player.team ? ` · ${player.team}` : ''}</p>
                </div>
                <Select
                  value={draftStatuses[player.uid] || 'available'}
                  onValueChange={(value: PlayerAvailability) => setDraftStatuses(current => ({ ...current, [player.uid]: value }))}
                >
                  <SelectTrigger className="h-9 w-[132px] shrink-0 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(AVAILABILITY_LABELS) as PlayerAvailability[]).map(status => (
                      <SelectItem key={status} value={status}>{AVAILABILITY_LABELS[status]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))
          ) : (
            <p className="rounded-xl border border-dashed border-[#E3EAEF] p-5 text-center text-sm text-[#5B6B7A]">
              No players are currently in this readiness group.
            </p>
          )}
        </div>

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={handleRemove} disabled={saving || isLoading || !visiblePlayers.length} className="w-full sm:w-auto">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
            Remove
          </Button>
          <Button type="button" onClick={handlePublish} disabled={saving || isLoading || !visiblePlayers.length} className="w-full bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#18c5a1] sm:w-auto">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Publish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
