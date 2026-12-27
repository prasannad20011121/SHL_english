import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { env } from '../../config/env.js';
import { authUser } from '../../middleware/auth.js';
import type { ClientApp } from '../../models/refresh-token.model.js';
import * as auth from './auth.service.js';

/**
 * One refresh cookie per app. Browsers share cookies between ports of the same host, so with a
 * single cookie, logging in to one app on localhost would log you out of the other.
 */
const REFRESH_COOKIES: Record<ClientApp, { name: string; path: string }> = {
  learner: { name: 'rt', path: '/api/auth' },
  admin: { name: 'rt_admin', path: '/api/admin/auth' },
};

function clientMeta(req: Request): auth.ClientMeta {
  return { userAgent: req.get('user-agent'), ip: req.ip };
}

/** The login handlers for one app. */
export function createAuthController(app: ClientApp) {
  const cookie = REFRESH_COOKIES[app];

  function cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: env.COOKIE_SAMESITE,
      path: cookie.path,
    };
  }

  function readRefreshCookie(req: Request): string | undefined {
    const value: unknown = req.cookies?.[cookie.name];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  function sendSession(res: Response, session: auth.Session, status = 200): void {
    res.cookie(cookie.name, session.refreshToken, {
      ...cookieOptions(),
      expires: session.refreshExpiresAt,
    });
    res.status(status).json({ user: session.user, accessToken: session.accessToken });
  }

  const register: RequestHandler = async (req, res) => {
    sendSession(res, await auth.register(req.body, clientMeta(req)), 201);
  };

  const login: RequestHandler = async (req, res) => {
    sendSession(res, await auth.login(app, req.body, clientMeta(req)));
  };

  const refresh: RequestHandler = async (req, res) => {
    try {
      sendSession(res, await auth.refresh(app, readRefreshCookie(req), clientMeta(req)));
    } catch (err) {
      res.clearCookie(cookie.name, cookieOptions());
      throw err;
    }
  };

  const logout: RequestHandler = async (req, res) => {
    await auth.logout(app, readRefreshCookie(req));
    res.clearCookie(cookie.name, cookieOptions());
    res.status(204).end();
  };

  const me: RequestHandler = async (req, res) => {
    res.json({ user: await auth.getUser(authUser(req).id) });
  };

  const forgotPassword: RequestHandler = async (req, res) => {
    await auth.requestPasswordReset(app, req.body.email);
    res.json({ message: 'If an account exists for this email, a reset link has been sent.' });
  };

  const resetPassword: RequestHandler = async (req, res) => {
    const { token, password } = req.body;
    sendSession(res, await auth.resetPassword(app, token, password, clientMeta(req)));
  };

  const changePassword: RequestHandler = async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const { id } = authUser(req);
    sendSession(
      res,
      await auth.changePassword(app, id, currentPassword, newPassword, clientMeta(req)),
    );
  };

  return { register, login, refresh, logout, me, forgotPassword, resetPassword, changePassword };
}
