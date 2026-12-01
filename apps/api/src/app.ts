import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { env } from './config/env.js';
import { errorHandler } from './shared/middleware/error-handler.js';
import { notFoundHandler } from './shared/middleware/not-found.js';
import { authRouter } from './features/auth/routes/auth.js';
import { healthRouter } from './features/health/routes/health.routes.js';
import { athletesRouter } from './features/athlete/routes/athletes.js';
import { clubsRouter } from './features/club/routes/clubs.js';
import { playersRouter } from './features/players/routes/players.js';
import { verificationRouter } from './features/verification/routes/verification.js';
import { squadInvitationsRouter } from './features/club/routes/squad-invitations.js';
import { messagingRouter } from './features/messaging/routes/messaging.js';
import { supportRouter } from './features/support/routes/support.js';
import { marketingRouter } from './features/marketing/routes/marketing.js';

export const app = express();

app.use(cors());
app.use(helmet());
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

app.get('/', (_req, res) => {
  res.json({
    name: 'Talent Graph Backend',
    status: 'running',
    apiPrefix: env.API_PREFIX,
  });
});

app.use(`${env.API_PREFIX}/auth`, authRouter);
app.use(`${env.API_PREFIX}/health`, healthRouter);
app.use(`${env.API_PREFIX}/athletes`, athletesRouter);
app.use(`${env.API_PREFIX}/players`, playersRouter);
app.use(`${env.API_PREFIX}/clubs`, clubsRouter);
app.use(`${env.API_PREFIX}/verification`, verificationRouter);
app.use(`${env.API_PREFIX}/squad-invitations`, squadInvitationsRouter);
app.use(`${env.API_PREFIX}/messaging`, messagingRouter);
app.use(`${env.API_PREFIX}/support`, supportRouter);
app.use(`${env.API_PREFIX}/marketing`, marketingRouter);

app.use(notFoundHandler);
app.use(errorHandler);
