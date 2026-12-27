import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import type { ClientApp } from '../../models/refresh-token.model.js';
import { createAuthController } from './auth.controller.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas.js';

/** A separate limit per route: 20 attempts per 15 minutes per IP address. */
const limiter = (limit = 20) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many attempts. Please wait a few minutes and try again.',
        },
      });
    },
  });

/**
 * The login routes for one app: `/api/auth` (learner) or `/api/admin/auth` (admin).
 * The admin app has no sign-up, and only admins can start a session there.
 */
export function createAuthRouter(app: ClientApp): Router {
  const router = Router();
  const ctrl = createAuthController(app);
  const signedIn = app === 'admin' ? [requireAuth, requireRole('admin')] : [requireAuth];

  if (app === 'learner') {
    router.post('/register', limiter(), validateBody(registerSchema), ctrl.register);
  }
  router.post('/login', limiter(), validateBody(loginSchema), ctrl.login);
  router.post('/refresh', limiter(120), ctrl.refresh);
  router.post('/logout', ctrl.logout);
  router.get('/me', signedIn, ctrl.me);
  router.post(
    '/forgot-password',
    limiter(5),
    validateBody(forgotPasswordSchema),
    ctrl.forgotPassword,
  );
  router.post('/reset-password', limiter(), validateBody(resetPasswordSchema), ctrl.resetPassword);
  router.post(
    '/change-password',
    limiter(),
    signedIn,
    validateBody(changePasswordSchema),
    ctrl.changePassword,
  );
  return router;
}
