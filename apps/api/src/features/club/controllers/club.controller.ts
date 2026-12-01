import type { Request, Response, NextFunction } from 'express';
import { ClubSchema } from '@workspace/contracts';
import { ClubService } from '../services/club.service.js';

export class ClubController {
  constructor(private readonly clubService = new ClubService()) {}

  list = (_req: Request, res: Response, next: NextFunction) => {
    try {
      return res.json(this.clubService.list());
    } catch (error) {
      return next(error);
    }
  };

  create = (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = ClubSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          message: 'Invalid club payload',
          issues: parsed.error.issues,
        });
      }

      const club = this.clubService.create(parsed.data);
      return res.status(201).json({
        message: 'Club created',
        item: club,
      });
    } catch (error) {
      return next(error);
    }
  };
}
