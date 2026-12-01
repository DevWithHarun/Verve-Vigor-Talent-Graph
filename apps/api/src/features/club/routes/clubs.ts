import { Router } from 'express';
import { ClubController } from '../controllers/club.controller.js';

export const clubsRouter = Router();
const clubController = new ClubController();

clubsRouter.get('/', clubController.list);
clubsRouter.post('/', clubController.create);
