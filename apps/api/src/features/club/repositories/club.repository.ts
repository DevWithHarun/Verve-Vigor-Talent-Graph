import type { Club } from '@workspace/contracts';

export interface ClubRepository {
  list(): Club[];
  create(club: Club): void;
}

export class InMemoryClubRepository implements ClubRepository {
  // Sample-only storage; replace with a persistent repository before production.
  private readonly clubs: Club[] = [
    { id: 'club_001', name: 'Nairobi City FC', country: 'Kenya', status: 'active' },
    { id: 'club_002', name: 'Kisumu Stars', country: 'Kenya', status: 'pending' },
  ];

  list() {
    return this.clubs;
  }

  create(club: Club) {
    this.clubs.push(club);
  }
}
