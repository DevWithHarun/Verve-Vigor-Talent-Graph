export const USER_ROLES = ['athlete', 'scout', 'coach', 'club', 'admin', 'analyst'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CLUB_MEMBER_ROLES = [
  'admin',
  'scout',
  'coach',
  'analyst',
  'assistant_coach',
  'gk_coach',
  'athlete',
] as const;
export type ClubMemberRole = (typeof CLUB_MEMBER_ROLES)[number];

export const MESSAGING_ROLES = [
  'club',
  'admin',
  'coach',
  'assistant_coach',
  'analyst',
  'gk_coach',
  'athlete',
  'scout',
] as const;
export type MessagingRole = (typeof MESSAGING_ROLES)[number];

export const MESSAGING_STAFF_ROLES = [
  'club',
  'admin',
  'coach',
  'assistant_coach',
  'analyst',
  'gk_coach',
] as const satisfies readonly MessagingRole[];

export const CLUB_ADMIN_ROLES = ['club', 'admin'] as const satisfies readonly MessagingRole[];

export const ONBOARDING_ROLE_CODES = ['athlete', 'scout', 'coach', 'club'] as const satisfies readonly UserRole[];
export type OnboardingRole = (typeof ONBOARDING_ROLE_CODES)[number];

export const MARKETING_AUDIENCE_ROLES = ['athlete', 'scout', 'coach', 'club', 'analyst'] as const satisfies readonly UserRole[];

export const COACHING_STAFF_ROLES = ['coach', 'assistant_coach', 'analyst', 'gk_coach'] as const;
export const DIRECT_CLUB_STAFF_ROLES = ['coach', 'assistant_coach', 'analyst', 'gk_coach', 'scout'] as const;
export const CLUB_TEAM_STAFF_ROLES = [
  'coach',
  'assistant_coach',
  'gk_coach',
  'fitness_coach',
  'scout',
  'analyst',
  'video_analyst',
  'physio',
  'doctor',
  'kit_manager',
  'staff',
] as const;
export type DirectClubStaffRole = (typeof DIRECT_CLUB_STAFF_ROLES)[number];
