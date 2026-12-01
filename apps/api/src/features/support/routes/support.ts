import { Router } from 'express';
import { rateLimit } from '../../../shared/middleware/rate-limit.js';
import { requireRole } from '../../../shared/middleware/require-role.js';
import { validateBody } from '../../../shared/middleware/validate.js';
import { SupportController } from '../controllers/support.controller.js';
import {
  CreateSupportTicketSchema,
  NotifySupportTicketSchema,
  ReplyToSupportTicketSchema,
  SupportChatSchema,
} from '../support.schemas.js';

export const supportRouter = Router();
const supportController = new SupportController();

supportRouter.post(
  '/chat',
  rateLimit({ max: 20, windowMs: 60_000 }),
  validateBody(SupportChatSchema),
  supportController.chat,
);
supportRouter.post(
  '/tickets',
  rateLimit({ max: 5, windowMs: 60 * 60_000 }),
  validateBody(CreateSupportTicketSchema),
  supportController.createTicket,
);
supportRouter.post(
  '/notify',
  rateLimit({ max: 10, windowMs: 60 * 60_000 }),
  validateBody(NotifySupportTicketSchema),
  supportController.notify,
);
supportRouter.post(
  '/reply',
  requireRole('admin'),
  rateLimit({ max: 30, windowMs: 10 * 60_000 }),
  validateBody(ReplyToSupportTicketSchema),
  supportController.reply,
);
