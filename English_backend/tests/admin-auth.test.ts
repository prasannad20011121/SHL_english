import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RefreshToken } from '../src/models/refresh-token.model.js';
import { User } from '../src/models/user.model.js';
import { setMailTransport, type MailMessage } from '../src/services/mail/mailer.js';
import {
  app,
  bearer,
  createAdmin,
  newAgent,
  refreshCookie,
  registerAndLogin,
  validUser,
} from './helpers.js';

const ADMIN = { email: 'admin@example.com', password: 'admin1234' };
const value = (cookie: string) => cookie.slice(cookie.indexOf('=') + 1);

describe('admin app login', () => {
  it('logs an admin in with its own httpOnly cookie', async () => {
    await createAdmin();
    const res = await request(app).post('/api/admin/auth/login').send(ADMIN).expect(200);
    expect(res.body.user.role).toBe('admin');

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatch(/^rt_admin=/);
    expect(cookies[0]).toMatch(/HttpOnly/i);
    expect(cookies[0]).toMatch(/Path=\/api\/admin\/auth/);
  });

  it('refuses a learner, without starting a session', async () => {
    await registerAndLogin();
    const before = await RefreshToken.countDocuments();
    const res = await request(app)
      .post('/api/admin/auth/login')
      .send({ email: validUser.email, password: validUser.password })
      .expect(403);
    expect(res.body.error.code).toBe('ADMIN_ONLY');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await RefreshToken.countDocuments()).toBe(before);
  });

  it('does not reveal who is an admin when the password is wrong', async () => {
    await registerAndLogin();
    const res = await request(app)
      .post('/api/admin/auth/login')
      .send({ email: validUser.email, password: 'wrong1234' })
      .expect(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('has no sign-up route', async () => {
    await request(app).post('/api/admin/auth/register').send(validUser).expect(404);
    expect(await User.countDocuments()).toBe(0);
  });

  it('keeps /me and change-password for admins only', async () => {
    const { accessToken: learner } = await registerAndLogin();
    await request(app).get('/api/admin/auth/me').expect(401);
    await request(app).get('/api/admin/auth/me').set(bearer(learner)).expect(403);
    await request(app)
      .post('/api/admin/auth/change-password')
      .set(bearer(learner))
      .send({ currentPassword: validUser.password, newPassword: 'newpass456' })
      .expect(403);

    const { accessToken } = await createAdmin();
    const res = await request(app).get('/api/admin/auth/me').set(bearer(accessToken)).expect(200);
    expect(res.body.user.email).toBe(ADMIN.email);
  });
});

describe('separate sessions per app', () => {
  it('lets one browser stay logged in to both apps', async () => {
    const { agent } = await createAdmin();
    await agent.post('/api/auth/register').send(validUser).expect(201);

    const admin = await agent.post('/api/admin/auth/refresh').expect(200);
    const learner = await agent.post('/api/auth/refresh').expect(200);
    expect(admin.body.user.email).toBe(ADMIN.email);
    expect(learner.body.user.email).toBe(validUser.email);

    // Logging out of one app leaves the other alone.
    await agent.post('/api/auth/logout').expect(204);
    await agent.post('/api/auth/refresh').expect(401);
    await agent.post('/api/admin/auth/refresh').expect(200);
  });

  it("refuses the other app's token, even for an admin", async () => {
    await createAdmin();
    const viaLearner = await request(app).post('/api/auth/login').send(ADMIN).expect(200);
    const viaAdmin = await request(app).post('/api/admin/auth/login').send(ADMIN).expect(200);

    await request(app)
      .post('/api/admin/auth/refresh')
      .set('Cookie', `rt_admin=${value(refreshCookie(viaLearner)!)}`)
      .expect(401);
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `rt=${value(refreshCookie(viaAdmin, 'rt_admin')!)}`)
      .expect(401);

    // The wrong app cannot end them either.
    await request(app)
      .post('/api/admin/auth/refresh')
      .set('Cookie', refreshCookie(viaAdmin, 'rt_admin')!)
      .expect(200);
  });

  it('ends the admin session when the admin role is removed', async () => {
    const { agent } = await createAdmin();
    await agent.post('/api/admin/auth/refresh').expect(200);
    await User.updateOne({ email: ADMIN.email }, { role: 'student' });

    const res = await agent.post('/api/admin/auth/refresh').expect(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
    await request(app).post('/api/admin/auth/login').send(ADMIN).expect(403);
  });

  it('ends sessions in both apps when the password changes', async () => {
    const { agent, accessToken } = await createAdmin();
    const learnerSide = newAgent();
    await learnerSide.post('/api/auth/login').send(ADMIN).expect(200);

    await agent
      .post('/api/admin/auth/change-password')
      .set(bearer(accessToken))
      .send({ currentPassword: ADMIN.password, newPassword: 'newpass456' })
      .expect(200);
    await learnerSide.post('/api/auth/refresh').expect(401);
    await agent.post('/api/admin/auth/refresh').expect(200);
  });
});

describe('admin password reset', () => {
  const sent: MailMessage[] = [];
  const transport = { send: vi.fn(async (m: MailMessage) => void sent.push(m)) };
  setMailTransport(transport);

  afterEach(() => {
    sent.length = 0;
  });

  const forgot = (path: string, email: string) =>
    request(app).post(`${path}/forgot-password`).send({ email }).expect(200);
  const tokenFrom = (mail: MailMessage) =>
    new URL(mail.text.match(/https?:\/\/\S+/)![0]).searchParams.get('token')!;

  it('links to the app the request came from', async () => {
    await createAdmin();
    await forgot('/api/admin/auth', ADMIN.email);
    await forgot('/api/auth', ADMIN.email);
    expect(sent[0]!.text).toContain('http://localhost:4300/reset-password?token=');
    expect(sent[1]!.text).toContain('http://localhost:4200/reset-password?token=');
  });

  it('sends nothing to a learner but answers the same way', async () => {
    await registerAndLogin();
    const learner = await forgot('/api/admin/auth', validUser.email);
    const unknown = await forgot('/api/admin/auth', 'nobody@example.com');
    expect(learner.body).toEqual(unknown.body);
    expect(sent).toHaveLength(0);
  });

  it("does not accept a learner's reset link, and leaves the password unchanged", async () => {
    await registerAndLogin();
    await forgot('/api/auth', validUser.email);
    const token = tokenFrom(sent[0]!);
    await request(app)
      .post('/api/admin/auth/reset-password')
      .send({ token, password: 'newpass456' })
      .expect(400);
    await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password })
      .expect(200);
  });
});

describe('CORS', () => {
  it('allows both web apps and no one else', async () => {
    for (const origin of ['http://localhost:4200', 'http://localhost:4300']) {
      const res = await request(app).get('/api/health').set('Origin', origin);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
    const other = await request(app).get('/api/health').set('Origin', 'http://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});
