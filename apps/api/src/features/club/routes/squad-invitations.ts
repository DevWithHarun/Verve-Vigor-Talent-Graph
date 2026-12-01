import { Router } from 'express';
import { SquadInvitationController } from '../controllers/squad-invitation.controller.js';

export const squadInvitationsRouter = Router();
const squadInvitationController = new SquadInvitationController();

squadInvitationsRouter.post('/', squadInvitationController.create);
