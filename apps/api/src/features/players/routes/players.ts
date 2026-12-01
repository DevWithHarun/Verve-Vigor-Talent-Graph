import { Router } from 'express';
import { PlayerController } from '../controllers/player.controller.js';

export const playersRouter = Router();
const playerController = new PlayerController();

playersRouter.get('/', playerController.list);
playersRouter.get('/:id', playerController.getById);
playersRouter.post('/', playerController.create);
