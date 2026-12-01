import type { Request, Response } from 'express';
import { SquadInvitationService } from '../services/squad-invitation.service.js';

export class SquadInvitationController {
  constructor(private readonly squadInvitationService = new SquadInvitationService()) {}

  create = async (req: Request, res: Response) => {
    const authorization = req.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    try {
      const result = await this.squadInvitationService.create(token, req.body, req.get('origin'));
      return res.status(result.status).json(result.body);
    } catch (error) {
      console.error('[Squad invitations] Failed to create invitation:', error instanceof Error ? error.message : 'Unknown error');
      return res.status(500).json({ error: 'Could not create the squad invitation.' });
    }
  };
}
