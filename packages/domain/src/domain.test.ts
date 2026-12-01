import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ATTRIBUTE_LIST,
  CLUB_ADMIN_ROLES,
  CLUB_MEMBER_ROLES,
  CLUB_POSITION_GROUPS,
  CLUB_TEAM_STAFF_ROLES,
  COACHING_STAFF_ROLES,
  DEFAULT_VERIFICATION_LEVEL,
  DIRECT_CLUB_STAFF_ROLES,
  FOOTBALL_POSITION_CODES,
  MARKETING_AUDIENCE_ROLES,
  MESSAGING_ROLES,
  MESSAGING_STAFF_ROLES,
  ONBOARDING_ROLE_CODES,
  SCOUT_INVITATION_POSITIONS,
  SQUAD_INVITATION_POSITIONS,
  USER_ROLES,
  VERIFICATION_LEVELS,
  VERIFICATION_LEVEL_OPTIONS,
  calculateAverageMatchRating,
  calculateMatchDerivedScores,
  calculateTalentGraphScore,
  positionalMetrics,
} from './index';

test('match scoring preserves neutral fallbacks when match statistics are missing', () => {
  assert.deepEqual(calculateMatchDerivedScores([{}]), {
    performanceIndex: 0,
    efficiencyIndex: 30,
    consistencyIndex: 50,
    riskIndex: 43,
    talentScore: 27,
  });
});

test('match scoring preserves its established output for explicit zero statistics', () => {
  assert.deepEqual(calculateMatchDerivedScores([{
    apps: 0,
    minutes: 0,
    rating: 0,
    goals: 0,
    assists: 0,
    shots: 0,
    duelsWon: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
  }]), {
    performanceIndex: 0,
    efficiencyIndex: 30,
    consistencyIndex: 50,
    riskIndex: 43,
    talentScore: 27,
  });
});

test('extracted athlete scoring preserves metric normalization and attribute pillars', () => {
  const score = calculateTalentGraphScore({
    rawMetrics: {
      illinoisAgility: [{ value: 16.25 }],
      sprint30m: [{ value: '4.15' }],
      verticalJump: [{ value: 57.5 }],
      passCompletion: [{ value: 77.5 }],
    },
    detailedAttributes: {
      Physical: { speed: 7.5 },
      Mental: { decisions: 6.5 },
      Technical: { passing: 8.5 },
    },
  }, null);

  assert.deepEqual(score.metricScores, {
    'Illinois Agility': 50,
    '30m Sprint': 50,
    'Vertical Jump': 50,
    Physical: 75,
    Tactical: 65,
    Impact: 50,
    Technical: 85,
    'Pass Completion': 50,
  });
});

test('match rating uses the weighted average and returns zero without rated appearances', () => {
  assert.equal(calculateAverageMatchRating(23, 3), 23 / 3);
  assert.equal(calculateAverageMatchRating(0, 0), 0);
});

test('domain constants retain the existing positions, roles, attributes, and verification choices', () => {
  assert.deepEqual(FOOTBALL_POSITION_CODES, ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'CF']);
  assert.deepEqual(SQUAD_INVITATION_POSITIONS, ['GK', 'DEF', 'MID', 'WNG', 'FWD', 'STR']);
  assert.deepEqual(SCOUT_INVITATION_POSITIONS, [
    'Goalkeeper', 'Centre Back', 'Left Back', 'Right Back', 'Sweeper',
    'Defensive Midfielder', 'Central Midfielder', 'Attacking Midfielder',
    'Left Midfielder', 'Right Midfielder', 'Left Winger', 'Right Winger',
    'Centre Forward', 'Striker', 'Second Striker',
  ]);
  assert.deepEqual(CLUB_POSITION_GROUPS, ['Goalkeeper', 'Defence', 'Midfield', 'Wingers', 'Forwards', 'Strikers']);
  assert.deepEqual(USER_ROLES, ['athlete', 'scout', 'coach', 'club', 'admin', 'analyst']);
  assert.deepEqual(CLUB_MEMBER_ROLES, ['admin', 'scout', 'coach', 'analyst', 'assistant_coach', 'gk_coach', 'athlete']);
  assert.deepEqual(MESSAGING_ROLES, ['club', 'admin', 'coach', 'assistant_coach', 'analyst', 'gk_coach', 'athlete', 'scout']);
  assert.deepEqual(MESSAGING_STAFF_ROLES, ['club', 'admin', 'coach', 'assistant_coach', 'analyst', 'gk_coach']);
  assert.deepEqual(CLUB_ADMIN_ROLES, ['club', 'admin']);
  assert.deepEqual(ONBOARDING_ROLE_CODES, ['athlete', 'scout', 'coach', 'club']);
  assert.deepEqual(MARKETING_AUDIENCE_ROLES, ['athlete', 'scout', 'coach', 'club', 'analyst']);
  assert.deepEqual(COACHING_STAFF_ROLES, ['coach', 'assistant_coach', 'analyst', 'gk_coach']);
  assert.deepEqual(DIRECT_CLUB_STAFF_ROLES, ['coach', 'assistant_coach', 'analyst', 'gk_coach', 'scout']);
  assert.deepEqual(CLUB_TEAM_STAFF_ROLES, [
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
  ]);
  assert.deepEqual(Object.keys(ATTRIBUTE_LIST), ['Technical', 'Mental', 'Physical']);
  assert.deepEqual(Object.keys(positionalMetrics.football), ['forward', 'midfielder', 'defender', 'goalkeeper']);
  assert.equal(DEFAULT_VERIFICATION_LEVEL, 'L3 - Official Source Confirmed');
  assert.deepEqual(VERIFICATION_LEVELS, ['L0', 'L1', 'L2', 'L3', 'L4']);
  assert.deepEqual(VERIFICATION_LEVEL_OPTIONS, [
    { value: 'L2 - Organization Confirmed', label: 'L2 Organization Confirmed (Club/Academy)' },
    { value: 'L3 - Official Source Confirmed', label: 'L3 Official Source Confirmed (Federation/League)' },
    { value: 'L4 - Multi-Source Confirmed', label: 'L4 Multi-Source Confirmed (Consensus Verification)' },
  ]);
});
