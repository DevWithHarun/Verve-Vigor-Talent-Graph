import type { Player } from '@workspace/contracts';

export interface PlayerRepository {
  list(): Player[];
  findById(id: string): Player | null;
  create(player: Player): void;
}

export class InMemoryPlayerRepository implements PlayerRepository {
  // Sample-only storage; replace with a persistent repository before production.
  private readonly players: Player[] = [
    { id: 'player_001', fullName: 'Kevin Mbugua', position: 'Forward', clubId: 'club_001', status: 'verified' },
    { id: 'player_002', fullName: 'Daniel Oduor', position: 'Midfielder', clubId: 'club_001', status: 'active' },
  ];

  list() {
    return this.players;
  }

  findById(id: string) {
    return this.players.find((player) => player.id === id) ?? null;
  }

  create(player: Player) {
    this.players.push(player);
  }
}
