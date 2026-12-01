import assert from 'node:assert/strict';
import test from 'node:test';
import { ClubService } from '../services/club.service.js';
import { InMemoryClubRepository } from './club.repository.js';

test('club service lists the existing sample clubs and reflects created clubs', () => {
  const service = new ClubService(new InMemoryClubRepository());

  assert.deepEqual(service.list(), {
    items: [
      { id: 'club_001', name: 'Nairobi City FC', country: 'Kenya', status: 'active' },
      { id: 'club_002', name: 'Kisumu Stars', country: 'Kenya', status: 'pending' },
    ],
    total: 2,
  });

  const club = { id: 'club_003', name: 'Coast United', status: 'active' as const };
  assert.deepEqual(service.create(club), club);
  assert.equal(service.list().total, 3);
  assert.deepEqual(service.list().items[2], club);
});
