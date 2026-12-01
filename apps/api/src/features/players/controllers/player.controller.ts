import type { Request, Response, NextFunction } from 'express';
import { PlayerSchema } from '@workspace/contracts';
import { PlayerService } from '../services/player.service.js';

export class PlayerController {
  constructor(private readonly playerService = new PlayerService()) {}

  list = (_req: Request, res: Response, next: NextFunction) => {
    try {
      return res.json(this.playerService.list());
    } catch (error) {
      return next(error);
    }
  };

  getById = (req: Request, res: Response, next: NextFunction) => {
    try {
      const playerId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const player = this.playerService.getById(playerId);
      if (!player) {
        return res.status(404).json({ message: 'Player not found' });
      }

      return res.json({ item: player });
    } catch (error) {
      return next(error);
    }
  };

  create = (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = PlayerSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          message: 'Invalid player payload',
          issues: parsed.error.issues,
        });
      }

      const player = this.playerService.create(parsed.data);
      return res.status(201).json({
        message: 'Player created',
        item: player,
      });
    } catch (error) {
      return next(error);
    }
  };
}
