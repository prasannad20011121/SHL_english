import { Router } from 'express';
import { notFound } from '../middleware/error-handler.js';
import { adminRouter } from '../modules/admin/admin.routes.js';
import { adminQuestionsRouter } from '../modules/questions/admin-questions.routes.js';
import { createAuthRouter } from '../modules/auth/auth.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import {
  practiceRouter,
  questionsRouter,
  statsHandler,
} from '../modules/practice/practice.routes.js';
import { recordingsRouter } from '../modules/recordings/recordings.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', createAuthRouter('learner'));
apiRouter.use('/users/me/stats', statsHandler);
apiRouter.use('/users', usersRouter);
apiRouter.use('/practice', practiceRouter);
apiRouter.use('/questions', questionsRouter);
apiRouter.use('/recordings', recordingsRouter);
// Before the other /admin routes, which all require a logged-in admin.
apiRouter.use('/admin/auth', createAuthRouter('admin'), notFound);
apiRouter.use('/admin/questions', adminQuestionsRouter);
apiRouter.use('/admin', adminRouter);
