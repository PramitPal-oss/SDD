import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/auth.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { meRouter, referenceRouter } from './modules/access/me.routes.js';
import { adminSkillsRouter, skillsRouter } from './modules/skills/skills.routes.js';
import { importRouter } from './modules/employees/import.routes.js';
import { postingsRouter } from './modules/postings/postings.routes.js';
import { openingsRouter } from './modules/applications/openings.routes.js';
import { applicationsRouter } from './modules/applications/applications.routes.js';
import { decisionsRouter, managerRouter } from './modules/applications/decisions.routes.js';
import { applicantsRouter } from './modules/applications/applicants.routes.js';
import { shortlistRouter } from './modules/applications/shortlist.routes.js';
import { hrInterviewsRouter, interviewsRouter } from './modules/applications/interviews.routes.js';
import { oversightRouter } from './modules/oversight/oversight.routes.js';
import { transfersRouter } from './modules/transfers/transfers.routes.js';
import { notificationFailuresRouter, notificationsRouter } from './modules/notifications/notifications.routes.js';

import { docsRouter } from './modules/docs/docs.routes.js';

export const app = express();

app.disable('x-powered-by');
// The API documentation page loads its own styles and scripts, so it is served without the strict CSP.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.use('/api', docsRouter);
app.get('/api/health', (_req, res) => { res.json({ status: 'ok' }); });

const v1 = express.Router();
v1.use('/auth', authRouter);
v1.use(requireAuth);
v1.use(meRouter);
v1.use('/reference', referenceRouter);
v1.use('/skills', skillsRouter);
v1.use('/admin/skills', adminSkillsRouter);
v1.use('/admin/employees', importRouter);
v1.use('/job-postings', postingsRouter);
v1.use('/job-postings', applicantsRouter);
v1.use('/job-openings', openingsRouter);
v1.use('/manager', managerRouter);
v1.use('/hr', hrInterviewsRouter);
v1.use('/applications', decisionsRouter);
v1.use('/applications', shortlistRouter);
v1.use('/applications', interviewsRouter);
v1.use('/applications', applicationsRouter);
v1.use('/admin/transfers', transfersRouter);
v1.use('/oversight', oversightRouter);
v1.use('/notifications', notificationsRouter);
v1.use('/hr/notification-failures', notificationFailuresRouter);
app.use('/api/v1', v1);

app.use(notFound);
app.use(errorHandler);
