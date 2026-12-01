import type { UserRole } from '@workspace/domain/roles';

export interface UserAccount {
  id: string;
  email: string | null;
  firstName: string;
  lastName: string;
  creationTimestamp: string;
  isEmailVerified: boolean;
  role?: UserRole;
  profileCompleted?: boolean;
  onboardingStep?: string;
  updatedAt?: string;
  loginHistory?: string[];
  subscribeToEmails?: boolean;
}

export interface MetricEntry {
  value: number;
  unit: string;
  measuredAt: string;
  method: 'self-reported' | 'tested';
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface InjuryRecord {
  id: string;
  type: string;
  bodyPart: string;
  severity: 'minor' | 'moderate' | 'major';
  dateOccurred: string;
  recoveryDate?: string;
  notes?: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface MedicalScreening {
  id: string;
  date: string;
  clinic: string;
  officer: string;
  type: 'cardiac' | 'musculoskeletal' | 'general' | 'other';
  result: 'pass' | 'flag' | 'fail';
  verifiedBy?: string;
  verifiedAt?: string;
  notes?: string;
  attachmentUrl?: string;
}

export interface GpsTrainingLoad {
  id: string;
  date: string;
  sessionId?: string;
  distanceKm: number;
  durationMinutes: number;
  load?: number;
  deviceId?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  source: 'gps' | 'manual';
}

export interface PreviousTeam {
  id: string;
  teamName: string;
  country: string;
  league?: string;
  role: string;
  from: string;
  to?: string;
  appearances?: number;
  goals?: number;
  assists?: number;
}

export interface MatchEntry {
  id: string;
  competition: string;
  category?: 'friendly' | 'cup' | 'league' | 'national' | 'other';
  opponent?: string;
  apps: number;
  minutes: number;
  rating: number;
  goals: number;
  assists: number;
  shots: number;
  duelsWon: number;
  fouls: number;
  saves: number;
  yellowCards: number;
  redCards: number;
  cleanSheet?: boolean;
  manOfTheMatch?: boolean;
  isVerified: boolean;
  updatedAt: string;
  clubMatchId?: string;
  statsLogged?: boolean;
}

export interface AttributeScores {
  Technical: Record<string, number>;
  Mental: Record<string, number>;
  Physical: Record<string, number>;
}
