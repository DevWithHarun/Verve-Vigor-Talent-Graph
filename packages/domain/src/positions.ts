export const FOOTBALL_POSITION_CODES = [
  'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'CF',
] as const;

export const SQUAD_INVITATION_POSITIONS = ['GK', 'DEF', 'MID', 'WNG', 'FWD', 'STR'] as const;
export const SCOUT_INVITATION_POSITIONS = [
  'Goalkeeper', 'Centre Back', 'Left Back', 'Right Back', 'Sweeper',
  'Defensive Midfielder', 'Central Midfielder', 'Attacking Midfielder',
  'Left Midfielder', 'Right Midfielder', 'Left Winger', 'Right Winger',
  'Centre Forward', 'Striker', 'Second Striker',
] as const;

export const CLUB_POSITION_GROUPS = ['Goalkeeper', 'Defence', 'Midfield', 'Wingers', 'Forwards', 'Strikers'] as const;

export type FootballPositionCode = (typeof FOOTBALL_POSITION_CODES)[number];
export type SquadInvitationPosition = (typeof SQUAD_INVITATION_POSITIONS)[number];
export type ScoutInvitationPosition = (typeof SCOUT_INVITATION_POSITIONS)[number];
