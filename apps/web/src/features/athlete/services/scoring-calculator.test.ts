import assert from 'node:assert/strict';
import test from 'node:test';
import type { AthleteProfile, MatchEntry, UserAccount } from '@/shared/types';
import { calculateMatchDerivedScores, calculateTalentGraphScore } from './scoring-calculator';

const user: UserAccount = {
  id: 'user-1',
  email: 'athlete@example.com',
  firstName: 'Ari',
  lastName: 'Player',
  creationTimestamp: '2026-01-01T00:00:00.000Z',
  isEmailVerified: true,
};

function athlete(matchHistory: MatchEntry[] = []): AthleteProfile {
  return {
    uid: 'athlete-1',
    firstName: 'Ari',
    lastName: 'Player',
    gender: 'prefer-not-to-say',
    sport: 'football',
    age: 20,
    heightCm: 180,
    weightKg: 75,
    username: 'ari-player',
    profileCompleted: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    minutesPlayed: 0,
    leagueCoefficient: 1,
    yellowCards: 0,
    redCards: 0,
    matchHistory,
  };
}

test('empty match history uses the established neutral scores', () => {
  assert.deepEqual(calculateMatchDerivedScores([]), {
    performanceIndex: 50,
    efficiencyIndex: 50,
    consistencyIndex: 50,
    riskIndex: 50,
    talentScore: 50,
  });

  assert.deepEqual(calculateTalentGraphScore(athlete(), user), {
    performanceIndex: 50,
    efficiencyIndex: 50,
    consistencyIndex: 50,
    riskIndex: 50,
    talentGraphScore: 50,
    compositeScoutingIndex: 52,
    metricScores: {
      'Illinois Agility': 50,
      '30m Sprint': 50,
      'Vertical Jump': 50,
      Physical: 50,
      Tactical: 50,
      Impact: 50,
      Technical: 50,
      'Pass Completion': 50,
    },
    readinessTier: 'Developing',
  });
});

test('match scores preserve weighted ratings, consistency, discipline, and availability results', () => {
  const history: MatchEntry[] = [
    {
      id: 'match-1',
      competition: 'League',
      apps: 2,
      minutes: 180,
      rating: 7,
      goals: 1,
      assists: 2,
      shots: 5,
      duelsWon: 0,
      fouls: 2,
      saves: 0,
      yellowCards: 0,
      redCards: 0,
      isVerified: true,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'match-2',
      competition: 'Cup',
      apps: 1,
      minutes: 45,
      rating: 9,
      goals: 1,
      assists: 0,
      shots: 2,
      duelsWon: 0,
      fouls: 1,
      saves: 0,
      yellowCards: 1,
      redCards: 0,
      isVerified: true,
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
  ];

  assert.deepEqual(calculateMatchDerivedScores(history), {
    performanceIndex: 93,
    efficiencyIndex: 48,
    consistencyIndex: 85,
    riskIndex: 46,
    talentScore: 75,
  });

  const score = calculateTalentGraphScore(athlete(history), user);
  assert.equal(score.compositeScoutingIndex, 70);
  assert.equal(score.readinessTier, 'Semi-Pro');
});
