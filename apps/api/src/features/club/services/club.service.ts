import type { Club } from '@workspace/contracts';
import { InMemoryClubRepository, type ClubRepository } from '../repositories/club.repository.js';

export class ClubService {
  constructor(private readonly clubRepository: ClubRepository = new InMemoryClubRepository()) {}

  list() {
    const items = this.clubRepository.list();
    return { items, total: items.length };
  }

  create(club: Club) {
    this.clubRepository.create(club);
    return club;
  }
}
