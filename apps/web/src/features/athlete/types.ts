import type {
  AttributeScores,
  GpsTrainingLoad,
  InjuryRecord,
  MatchEntry,
  MedicalScreening,
  MetricEntry,
  PreviousTeam,
} from '@/shared/types/core';

export interface AthleteProfile {
  uid: string;
  firstName: string;
  lastName: string;
  gender: 'male' | 'female' | 'non-binary' | 'prefer-not-to-say';
  nickname?: string;
  jerseyNumber?: string;
  sport: string;
  position?: string;
  altPositions?: string[];
  dominantFoot?: 'Left' | 'Right' | 'Both';
  team?: string;
  affiliatedClubId?: string;
  clubName?: string;
  clubStatus?: 'pending' | 'active' | 'rejected';
  age: number;
  heightCm: number;
  weightKg: number;
  username: string;
  profileCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  isVerified?: boolean;
  photoUrl?: string;
  country?: string;
  county?: string;
  nationality?: string;
  // Insurance-verified passport extensions
  gpsDeviceId?: string;
  medicalScreenings?: MedicalScreening[];
  trainingLoads?: GpsTrainingLoad[];
  verifiedMinutes?: number;
  passportStatus?: 'incomplete' | 'pending' | 'verified';

  minutesPlayed: number;
  leagueCoefficient: number;
  yellowCards: number;
  redCards: number;

  matchHistory?: MatchEntry[];
  injuryHistory?: InjuryRecord[];
  previousTeams?: PreviousTeam[];
  ghostStats?: GhostMatchStat[];

  detailedAttributes?: AttributeScores;
  attributesVerified?: boolean;

  rawMetrics?: {
    [metricId: string]: MetricEntry[];
  };

  performanceIndex?: number;
  efficiencyIndex?: number;
  consistencyIndex?: number;
  contextIndex?: number;
  developmentIndex?: number;
  riskIndex?: number;

  talentGraphScore?: number;
  compositeScoutingIndex?: number;

  metricScores?: {
    [metricName: string]: number;
  };
  readinessTier?: 'Developing' | 'Semi-Pro' | 'Pro' | 'Raw' | 'Elite' | 'Advanced';
  bio?: string;
  highlightVideoUrl?: string;
  highlightVideoTitle?: string;
  showcaseVideos?: ShowcaseVideo[];
  likeCount?: number;
  phone?: string;
  activelyLooking?: boolean;
  availabilityDate?: string;
  marketplaceBio?: string;
}

export interface ShowcaseVideo {
  id: string;
  url: string;
  title?: string;
  uploadedAt: string;
}

export interface GhostMatchStat {
  matchId?: string;
  opponent: string;
  date: string;
  competition: string;
  apps: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  mins: number;
  rating: number;
  cleanSheet: boolean;
  pom: boolean;
}

export interface GhostPlayer {
  id?: string;
  uid?: string;
  name: string;
  position: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  clubId: string;
  coachId: string;
  coachName?: string;
  clubName?: string;
  matchStats: GhostMatchStat[];
  claimed: boolean;
  claimedBy?: string;
  claimedAt?: string;
  smsSentAt?: string;
  followUpScheduledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileView {
  viewerId: string;
  viewerName: string;
  viewerRole: string;
  viewedAt: string;
}

export interface ProfileComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

export interface ProfileReaction {
  userId: string;
  athleteId: string;
  likedAt: string;
}

export interface AthleteNotification {
  id: string;
  type: 'profile_view' | 'like' | 'comment' | 'club_approved' | 'club_rejected';
  actorName: string;
  actorRole: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface MatchConfirmation {
  id: string;
  athleteId: string;
  matchId: string;
  clubId: string;
  opponent: string;
  competition: string;
  date: string;
  category: string;
  stats: {
    goals: number;
    assists: number;
    minutes: number;
    rating: number;
    yellowCards: number;
    redCards: number;
    shots: number;
    duelsWon: number;
    fouls: number;
    saves: number;
    cleanSheet: boolean;
    manOfTheMatch: boolean;
  };
  status: 'pending' | 'confirmed' | 'flagged';
  disputeNote?: string;
  enteredBy: string;
  enteredByRole: 'coach' | 'analyst';
  createdAt: string;
  resolvedAt?: string;
}
