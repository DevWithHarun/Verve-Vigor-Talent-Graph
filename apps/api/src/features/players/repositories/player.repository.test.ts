import assert from 'node:assert/strict';
import test from 'node:test';
import { PlayerService } from '../services/player.service.js';
import { InMemoryPlayerRepository } from './player.repository.js';

test('player service lists sample records, looks them up, and retains created players', () => {
  const service = new PlayerService(new InMemoryPlayerRepository());

  assert.deepEqual(service.list(), {
    items: [
      { id: 'player_001', fullName: 'Kevin Mbugua', position: 'Forward', clubId: 'club_001', status: 'verified' },
      { id: 'player_002', fullName: 'Daniel Oduor', position: 'Midfielder', clubId: 'club_001', status: 'active' },
    ],
    total: 2,
  });
  assert.equal(service.getById('player_001')?.fullName, 'Kevin Mbugua');
  assert.equal(service.getById('missing'), null);

  const player = { id: 'player_003', fullName: 'Amina Ali', position: 'Defender', status: 'draft' as const };
  assert.deepEqual(service.create(player), player);
  assert.equal(service.list().total, 3);
  assert.deepEqual(service.getById('player_003'), player);
});
