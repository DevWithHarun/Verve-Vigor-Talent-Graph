export interface ScoutProfile {
  uid: string;
  name: string;
  username: string;
  entityType: 'individual' | 'organization';
  clubId?: string;
  bio?: string;
  website?: string;
  sports?: string[];
  photoUrl?: string;
  profileCompleted: boolean;
  isVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SearchFilters {
  positions?: string[];
  county?: string;
  ageMin?: number;
  ageMax?: number;
  scoreMin?: number;
  scoreMax?: number;
  riskBand?: 'low' | 'medium' | 'high';
  consistency?: 'poor' | 'average' | 'good' | 'excellent';
  verified?: boolean;
  activelyLooking?: boolean;
  clubStatus?: 'has_club' | 'no_club' | 'all';
  sort?: 'score' | 'recent' | 'alpha' | 'age';
}

export interface SavedSearch {
  id: string;
  name: string;
  filters: SearchFilters;
  notificationsEnabled: boolean;
  createdAt: string;
  lastMatchAt?: string;
}

export interface SavedAthlete {
  id: string;
  athleteId: string;
  savedAt: string;
  notes?: string;
}

export interface ScoutConnection {
  id: string;
  scoutId: string;
  athleteId: string;
  clubId?: string;
  status: 'pending' | 'accepted' | 'declined';
  recruitment_stage: 'connected' | 'evaluating' | 'shortlisted' | 'offer_extended' | 'signed' | 'rejected';
  createdAt: string;
  updatedAt: string;
  isReported?: boolean;
  reportReason?: string;
  reportedBy?: string;
  reportedAt?: string;
}

export interface ScoutAthleteData {
  id: string;
  notes?: string;
  aiScoutSummary?: {
    text: string;
    generatedAt: string;
    version: string;
  };
}
