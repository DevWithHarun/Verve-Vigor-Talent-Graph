import type { ClubMemberRole } from '@workspace/domain/roles';

export interface ClubProfile {
  uid: string;
  ownerUid?: string;
  clubName: string;
  logoUrl?: string;
  sportFocus: string[];
  location: string;
  contactEmail: string;
  contactPhone?: string;
  websiteLinks?: string[];
  venue?: string;
  charges?: string;
  winningAllowance?: string;
  gameAllowance?: string;
  profileCompleted: boolean;
  isVerified?: boolean;
  createdAt: string;
  onboardingCompletedAt: string;
  settings?: ClubSettings;
}

export interface ClubSettings {
  seasons: string[];
  competitions: string[];
  drillFocuses: string[];
  equipment: string[];
  absenceReasons: string[];
  courtType: 'grass' | 'futsal';
}

export interface ClubMember {
  id: string;
  userId: string;
  clubId: string;
  clubName?: string;
  role: ClubMemberRole;
  status: 'pending' | 'active' | 'club_invited' | 'rejected' | 'declined';
  joinedAt: string;
  invitedAt?: string;
  approvedBy?: string;
  displayName?: string;
  photoUrl?: string;
  team?: string;
}

export interface MatchLineupPlayer {
  athleteId?: string;
  name: string;
  position: string;
  jerseyNumber?: string;
}

export interface MatchReview {
  matchDurationMinutes?: number;
  homeShirtColor?: string;
  awayShirtColor?: string;
  refereeRating?: number;
  attendance?: number;
  playerOfTheMatch?: string;
  matchReport?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ClubMatch {
  id: string;
  clubId: string;
  competition: string;
  category?: 'friendly' | 'cup' | 'league' | 'national';
  opponent: string;
  date: string;
  location: string;
  venue?: string;
  kickoff?: string | null;
  status?: 'scheduled' | 'played';
  isDraft?: boolean;
  result?: 'W' | 'L' | 'D';
  score?: string;
  lineup?: MatchLineupPlayer[];
  bench?: MatchLineupPlayer[];
  formation?: string;
  goalsFor?: number;
  goalsAgainst?: number;
  cleanSheet?: boolean;
  failedToScore?: boolean;
  goals?: Array<{
    scorerId?: string | null;
    scorerName?: string | null;
    assisterId?: string | null;
    assisterName?: string | null;
    minute?: number;
    ownGoal?: boolean;
    type?: string;
  }>;
  events?: Array<Record<string, unknown>>;
  attendance?: number;
  homeShirtColor?: string;
  awayShirtColor?: string;
  halfTimeScore?: string;
  fullTimeScore?: string;
  matchReport?: string;
  playerOfTheMatch?: string;
  refereeRating?: number;
  matchDurationMinutes?: number;
  totalYellowCards?: number;
  totalRedCards?: number;
  updatedAt?: string;
  lineupSavedAt?: string;
  review?: MatchReview;
  createdAt: string;
}

export interface LiveMatchStatSnapshot {
  homeGoals: number;
  awayGoals: number;
  homeShotsOnTarget?: number;
  awayShotsOnTarget?: number;
  homeShotsOffTarget?: number;
  awayShotsOffTarget?: number;
  homeCorners?: number;
  awayCorners?: number;
  homeFreeKicks?: number;
  awayFreeKicks?: number;
  homeCrosses?: number;
  awayCrosses?: number;
  homeCutbacks?: number;
  awayCutbacks?: number;
  homePenetrationPasses?: number;
  awayPenetrationPasses?: number;
  homeFouls?: number;
  awayFouls?: number;
  homeAerialDuelsWon?: number;
  awayAerialDuelsWon?: number;
  homeGroundDuelsWon?: number;
  awayGroundDuelsWon?: number;
  homeGkSaves?: number;
  awayGkSaves?: number;
  homeOneVOne?: number;
  awayOneVOne?: number;
  homeYellows?: number;
  awayYellows?: number;
  homeTouchesInBox?: number;
  awayTouchesInBox?: number;
  homePossession?: number;
}

export interface LiveMatchEvent {
  id: string;
  matchId: string;
  type: 'goal' | 'yellow_card' | 'red_card' | 'substitution' | 'halftime' | 'fulltime' | 'kickoff';
  minute: number;
  team: 'home' | 'away';
  playerName?: string;
  assistPlayerName?: string;
  goalType?: 'open_play' | 'penalty' | 'free_kick' | 'own_goal' | 'header';
  goalBodyPart?: 'right_foot' | 'left_foot' | 'head' | 'other';
  goalDistance?: number;
  offsideFlag?: boolean;
  cardReason?: string;
  offPlayerName?: string;
  onPlayerName?: string;
  substitutionReason?: string;
  statSnapshot?: LiveMatchStatSnapshot;
  createdAt: string;
}

export interface LiveMatchRefereeDetails {
  centreReferee?: string;
  assistantReferee1?: string;
  assistantReferee2?: string;
  matchCommissioner?: string;
}

export interface LiveMatch {
  id: string;
  clubId: string;
  clubMatchId?: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  status: 'scheduled' | 'live' | 'halftime' | 'fulltime' | 'abandoned';
  currentMinute: number;
  refereeDetails?: LiveMatchRefereeDetails;
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
}

export interface MatchInvitation {
  id: string;
  athleteId: string;
  matchId: string;
  clubId: string;
  status: 'pending' | 'confirmed' | 'declined';
  matchData: {
    competition: string;
    opponent: string;
    date: string;
    location: string;
  };
  createdAt: string;
}

export interface PracticeSession {
  id: string;
  clubId: string;
  name: string;
  location: string;
  date: string;
  time: string;
  season: string;
  repeat: boolean;
  drills: string[];
  attendance: Record<string, 'present' | 'absent' | 'late'>;
  createdAt: string;
}

export interface Drill {
  id: string;
  clubId: string;
  name: string;
  description: string;
  focus: string;
  equipment: string[];
}

export interface ClubConversation {
  id: string;
  participants: string[];
  lastMessage?: string;
  updatedAt: string;
}

export interface ClubMessage {
  id: string;
  senderId: string;
  clubId: string;
  content: string;
  timestamp: string;
}

export interface NotificationHistoryItem {
  id: string;
  clubId: string;
  title: string;
  body: string;
  url: string;
  tag: string;
  sentAt: string;
  sentBy?: string;
  recipientCount: number;
}

export interface PendingMember {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  position?: string;
  jerseyNumber?: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  clubId?: string;
  clubName?: string;
}
