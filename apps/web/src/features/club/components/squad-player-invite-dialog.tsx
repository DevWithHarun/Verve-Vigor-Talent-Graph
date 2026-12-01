'use client';

import { useEffect, useState } from 'react';
import { useUser } from '@/integrations/firebase';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Loader2, Send, UserPlus } from 'lucide-react';
import { useToast } from '@/shared/hooks/use-toast';
import { SQUAD_INVITATION_POSITIONS } from '@workspace/domain/positions';

const POSITIONS = SQUAD_INVITATION_POSITIONS;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubId: string;
  clubName: string;
  teamOptions: string[];
  defaultTeam: string;
  currentCount: number;
}

export function SquadPlayerInviteDialog({
  open,
  onOpenChange,
  clubId,
  clubName,
  teamOptions,
  defaultTeam,
  currentCount,
}: Props) {
  const { user } = useUser();
  const { toast } = useToast();
  const [playerName, setPlayerName] = useState('');
  const [position, setPosition] = useState<(typeof POSITIONS)[number]>('GK');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [email, setEmail] = useState('');
  const [teamName, setTeamName] = useState(defaultTeam || 'First XI');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) setTeamName(defaultTeam || teamOptions[0] || 'First XI');
  }, [open, defaultTeam, teamOptions]);

  const ageValue = Number(age);
  const requiresGuardian = age !== '' && Number.isFinite(ageValue) && ageValue < 18;

  const resetForm = () => {
    setPlayerName('');
    setPosition('GK');
    setAge('');
    setPhone('');
    setGuardianPhone('');
    setEmail('');
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !sending) resetForm();
    onOpenChange(nextOpen);
  };

  const handleSendInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      toast({ variant: 'destructive', title: 'Sign in required', description: 'Sign in as a club admin to invite a player.' });
      return;
    }

    const parsedAge = Number(age);
    if (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 100) {
      toast({ variant: 'destructive', title: 'Check the player age', description: 'Enter a valid age.' });
      return;
    }
    if (parsedAge < 18 && !guardianPhone.trim()) {
      toast({ variant: 'destructive', title: 'Guardian contact required', description: 'Add a parent or guardian phone number for players under 18.' });
      return;
    }

    setSending(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/squad-invitations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          clubId,
          playerName: playerName.trim(),
          position,
          age: parsedAge,
          phone: phone.trim(),
          guardianPhone: guardianPhone.trim(),
          email: email.trim(),
          teamName,
        }),
      });
      const result = await response.json() as { success?: boolean; error?: string };
      if (!response.ok || result.success !== true) {
        throw new Error(result.error || 'The SMS invitation could not be sent.');
      }

      toast({
        title: 'Invite sent by SMS',
        description: `${playerName.trim()} can claim their profile and accept the ${teamName} invite from the text message.`,
      });
      resetForm();
      onOpenChange(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Invite not sent',
        description: error instanceof Error ? error.message : 'Could not send the SMS invitation.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-[#0B1B2B]">
            <UserPlus className="h-4 w-4 text-[#08806B]" />
            Invite a player
          </DialogTitle>
          <DialogDescription className="text-sm leading-5">
            {`Send a text from ${clubName}. The player claims their profile and accepts before joining your squad.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSendInvite} className="space-y-3">
          <div className="rounded-xl bg-[#E6F7F3] p-3 text-xs leading-5 text-[#08806B]">
            The player stays unclaimed and their profile is not shared with the club until they accept.
            {currentCount < 11 && <span className="ml-1 font-bold">{currentCount} of 11 squad places filled.</span>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="squad-invite-name">Full name</Label>
            <Input id="squad-invite-name" value={playerName} onChange={event => setPlayerName(event.target.value)} placeholder="e.g. Peter Njoroge" maxLength={100} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="squad-invite-position">Position</Label>
              <Select value={position} onValueChange={(value: (typeof POSITIONS)[number]) => setPosition(value)}>
                <SelectTrigger id="squad-invite-position"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {POSITIONS.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="squad-invite-age">Age</Label>
              <Input id="squad-invite-age" type="number" min={1} max={100} step={1} value={age} onChange={event => setAge(event.target.value)} placeholder="e.g. 19" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="squad-invite-phone">Phone (SMS invite link)</Label>
            <Input id="squad-invite-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="+254 7XX XXX XXX" required />
          </div>

          {requiresGuardian && (
            <div className="space-y-1.5">
              <Label htmlFor="squad-invite-guardian">Parent or guardian phone (required under 18)</Label>
              <Input id="squad-invite-guardian" type="tel" inputMode="tel" value={guardianPhone} onChange={event => setGuardianPhone(event.target.value)} placeholder="+254 7XX XXX XXX" required />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="squad-invite-email">Email (optional)</Label>
            <Input id="squad-invite-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="player@example.com" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="squad-invite-team">Squad team</Label>
            <Select value={teamName} onValueChange={setTeamName}>
              <SelectTrigger id="squad-invite-team"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[...new Set([defaultTeam, ...teamOptions].filter(Boolean))].map(team => (
                  <SelectItem key={team} value={team}>{team}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={sending}>Cancel</Button>
            <Button type="submit" disabled={sending || !clubId || !playerName.trim() || !phone.trim() || (requiresGuardian && !guardianPhone.trim())} className="gap-2 bg-[#00B38F] font-extrabold text-[#032B23] hover:bg-[#18c5a1]">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send invite
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
