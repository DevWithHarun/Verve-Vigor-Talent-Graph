import type { Player } from '@workspace/contracts';
import { InMemoryPlayerRepository, type PlayerRepository } from '../repositories/player.repository.js';

export class PlayerService {
  constructor(private readonly playerRepository: PlayerRepository = new InMemoryPlayerRepository()) {}

  list() {
    const items = this.playerRepository.list();
    return { items, total: items.length };
  }

  getById(id: string) {
    return this.playerRepository.findById(id);
  }

  create(player: Player) {
    this.playerRepository.create(player);
    return player;
  }
}
