import { Router } from 'express';
import { rateLimit } from '../../../shared/middleware/rate-limit.js';
import { requireRole } from '../../../shared/middleware/require-role.js';
import { validateBody } from '../../../shared/middleware/validate.js';
import { MarketingController } from '../controllers/marketing.controller.js';
import { QuickBlastSchema } from '../marketing.schemas.js';

export const marketingRouter = Router();
const marketingController = new MarketingController();

marketingRouter.post(
  '/quick-blast',
  requireRole('admin'),
  rateLimit({ max: 5, windowMs: 60 * 60_000 }),
  validateBody(QuickBlastSchema),
  marketingController.quickBlast,
);
