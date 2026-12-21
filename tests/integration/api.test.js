const http = require('http');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');
const db = require('../../src/models');
const createApp = require('../../src/app');
const { initSocket } = require('../../src/sockets');
const { runSeed } = require('../../src/seeders/seed');

const app = createApp();

describe('ClientSphere AI Backend API (Integration Tests)', () => {
  let adminToken;
  let priyaToken;
  let clientToken;
  let priyaClientId;
  let adminClientId;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    // Run full seed logic inline without closing shared sequelize
    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('Password@123', 4);

    const admin = await db.User.create({ name: 'Admin', email: 'admin@clientsphere.in', passwordHash, role: 'admin', timezone: 'Asia/Kolkata' });
    const priya = await db.User.create({ name: 'Priya', email: 'priya@clientsphere.in', passwordHash, role: 'manager', timezone: 'Asia/Kolkata' });
    const clientUser = await db.User.create({ name: 'Hudson User', email: 'client@hudson.com', passwordHash, role: 'client', timezone: 'America/New_York' });

    const hudson = await db.Client.create({
      companyName: 'Hudson Technologies Inc.',
      country: 'United States',
      countryCode: 'US',
      timezone: 'America/New_York',
      currency: 'USD',
      mrr: 18500,
      healthScore: 88,
      ownerId: priya.id,
      lastInteractionAt: new Date(),
    });
    const adminOnlyClient = await db.Client.create({
      companyName: 'Admin Owned Corp',
      country: 'United Kingdom',
      countryCode: 'GB',
      timezone: 'Europe/London',
      currency: 'GBP',
      mrr: 12000,
      healthScore: 42,
      ownerId: admin.id,
      lastInteractionAt: new Date(Date.now() - 25 * 86400000),
    });

    await clientUser.update({ clientId: hudson.id });
    priyaClientId = hudson.id;
    adminClientId = adminOnlyClient.id;

    // Seed portal test records (public vs private document, internal vs public issue comment)
    await db.Document.create({
      clientId: hudson.id,
      uploadedById: admin.id,
      title: 'Public Welcome Guide',
      originalFilename: 'guide.pdf',
      storedFilename: 'pub-guide.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
      category: 'other',
      isPublic: true,
    });
    await db.Document.create({
      clientId: hudson.id,
      uploadedById: admin.id,
      title: 'Internal Margin Sheet',
      originalFilename: 'internal.xlsx',
      storedFilename: 'priv-internal.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      fileSize: 2048,
      category: 'other',
      isPublic: false,
    });

    const issue = await db.Issue.create({
      issueNumber: 'ISS-TEST-001',
      clientId: hudson.id,
      assigneeId: priya.id,
      title: 'Portal SSO Question',
      description: 'Need SAML metadata confirmation',
      priority: 'high',
      status: 'open',
      slaDueAt: new Date(Date.now() + 24 * 3600000),
    });
    await db.IssueComment.create({ issueId: issue.id, authorId: priya.id, body: 'Public reply to client', isInternal: false });
    await db.IssueComment.create({ issueId: issue.id, authorId: priya.id, body: 'Internal engineering note - hidden', isInternal: true });

    // Login all 3 roles
    const aLogin = await request(app).post('/api/v1/auth/login').send({ email: 'admin@clientsphere.in', password: 'Password@123' });
    adminToken = aLogin.body.data.tokens.accessToken;

    const pLogin = await request(app).post('/api/v1/auth/login').send({ email: 'priya@clientsphere.in', password: 'Password@123' });
    priyaToken = pLogin.body.data.tokens.accessToken;

    const cLogin = await request(app).post('/api/v1/auth/login').send({ email: 'client@hudson.com', password: 'Password@123' });
    clientToken = cLogin.body.data.tokens.accessToken;
  });

  describe('Auth: Login, Refresh & Logout token_version Revocation', () => {
    test('registers, logs in, refreshes token, and revokes old tokens on logout', async () => {
      const noAuth = await request(app).post('/api/v1/auth/register').send({
        name: 'Nobody',
        email: 'nobody@clientsphere.in',
        password: 'Password@123',
      });
      expect(noAuth.status).toBe(401);

      const reg = await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${adminToken}`).send({
        name: 'Test Manager',
        email: 'test.mgr@clientsphere.in',
        password: 'Password@123',
      });
      expect(reg.status).toBe(201);
      const { accessToken, refreshToken } = reg.body.data.tokens;

      const refRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
      expect(refRes.status).toBe(200);
      const newAccess = refRes.body.data.tokens.accessToken;
      const newRefresh = refRes.body.data.tokens.refreshToken;

      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${newAccess}`);
      expect(logoutRes.status).toBe(200);

      // Both previous access & refresh tokens must now be rejected due to token_version increment
      const meAfterLogout = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${newAccess}`);
      expect(meAfterLogout.status).toBe(401);

      const refreshAfterLogout = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: newRefresh });
      expect(refreshAfterLogout.status).toBe(401);

      const oldAccessCheck = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
      expect(oldAccessCheck.status).toBe(401);
    });
  });

  describe('RBAC & Manager Scope Isolation', () => {
    test('account manager sees only owned clients and cannot access another manager client', async () => {
      const list = await request(app).get('/api/v1/clients').set('Authorization', `Bearer ${priyaToken}`);
      expect(list.status).toBe(200);
      expect(list.body.data.every((c) => c.id === priyaClientId)).toBe(true);

      const forbiddenGet = await request(app).get(`/api/v1/clients/${adminClientId}`).set('Authorization', `Bearer ${priyaToken}`);
      expect(forbiddenGet.status).toBe(403);

      const adminUsers = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${priyaToken}`);
      expect(adminUsers.status).toBe(403);
    });

    test('client role is blocked from staff endpoints', async () => {
      const res = await request(app).get('/api/v1/clients').set('Authorization', `Bearer ${clientToken}`);
      expect(res.status).toBe(403);
    });
  });

  describe('Client Portal Privacy', () => {
    test('hides is_internal issue comments and non-public documents from portal', async () => {
      const docs = await request(app).get('/api/v1/portal/documents').set('Authorization', `Bearer ${clientToken}`);
      expect(docs.status).toBe(200);
      expect(docs.body.data).toHaveLength(1);
      expect(docs.body.data[0].title).toBe('Public Welcome Guide');

      const issues = await request(app).get('/api/v1/portal/issues').set('Authorization', `Bearer ${clientToken}`);
      expect(issues.status).toBe(200);
      expect(issues.body.data[0].comments).toHaveLength(1);
      expect(issues.body.data[0].comments[0].body).toBe('Public reply to client');
    });
  });

  describe('Zod Validation 400 Responses', () => {
    test('returns 400 on invalid login, client, and invoice payloads', async () => {
      const badLogin = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email', password: '' });
      expect(badLogin.status).toBe(400);
      expect(badLogin.body.code).toBe('VALIDATION_ERROR');

      const badClient = await request(app)
        .post('/api/v1/clients')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyName: '' });
      expect(badClient.status).toBe(400);

      const badInvoice = await request(app)
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ clientId: priyaClientId, amount: -50, dueDate: '2026-12-31' });
      expect(badInvoice.status).toBe(400);
    });
  });

  describe('Core Endpoints, Auditing, Alerts, Scheduler, AI & Cron Runs', () => {
    test('creates and pays invoice while writing old/new JSON to audit_log', async () => {
      const inv = await request(app)
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ clientId: priyaClientId, amount: 5000, dueDate: '2026-12-31T00:00:00Z' });
      expect(inv.status).toBe(201);

      const paid = await request(app)
        .post(`/api/v1/invoices/${inv.body.data.id}/pay`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ amount: 5000 });
      expect(paid.status).toBe(200);
      expect(paid.body.data.status).toBe('paid');

      // Wait briefly for res.on('finish') audit hook
      await new Promise((r) => setTimeout(r, 100));
      const logs = await request(app).get('/api/v1/admin/audit-logs').set('Authorization', `Bearer ${adminToken}`);
      expect(logs.status).toBe(200);
      expect(logs.body.data.some((l) => l.entityType === 'invoices' && l.action === 'PAY')).toBe(true);
    });

    test('finds India-New York amber slots via /api/v1/scheduler/slots', async () => {
      const res = await request(app)
        .post('/api/v1/scheduler/slots')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ clientId: priyaClientId, managerTimezone: 'Asia/Kolkata', daysAhead: 4 });
      expect(res.status).toBe(200);
      expect(res.body.data.fallbackUsed).toBe(true);
      expect(res.body.data.tier).toBe('amber');
      expect(res.body.data.slots.length).toBeGreaterThan(0);
    });

    test('scans alerts, prevents duplicates, and respects 7-day dismiss cooldown', async () => {
      const scan1 = await request(app)
        .post(`/api/v1/alerts/scan/${adminClientId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(scan1.status).toBe(200);
      expect(scan1.body.data.createdCount).toBeGreaterThanOrEqual(1);

      // Second scan creates 0 duplicates
      const scan2 = await request(app)
        .post(`/api/v1/alerts/scan/${adminClientId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(scan2.body.data.createdCount).toBe(0);

      const alerts = await request(app)
        .get(`/api/v1/alerts?clientId=${adminClientId}&status=open`)
        .set('Authorization', `Bearer ${adminToken}`);
      const firstAlertId = alerts.body.data[0].id;

      const dismissed = await request(app)
        .post(`/api/v1/alerts/${firstAlertId}/dismiss`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(dismissed.status).toBe(200);

      // Rescan respects 7-day dismiss cooldown (does not recreate dismissed alert)
      const scan3 = await request(app)
        .post(`/api/v1/alerts/scan/${adminClientId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(scan3.body.data.createdCount).toBe(0);
    });

    test('uploads and deletes a document securely', async () => {
      const tmp = path.resolve(__dirname, 'upload-test.txt');
      fs.writeFileSync(tmp, 'hello clientsphere');
      const up = await request(app)
        .post('/api/v1/documents/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('clientId', priyaClientId)
        .field('title', 'Upload Test')
        .attach('file', tmp);
      fs.unlinkSync(tmp);
      expect(up.status).toBe(201);

      const del = await request(app)
        .delete(`/api/v1/documents/${up.body.data.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(del.status).toBe(200);
    });

    test('executes AI offline fallback and reports endpoints', async () => {
      const aiAsk = await request(app)
        .post('/api/v1/ai/ask')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ question: 'How are my clients doing?' });
      expect(aiAsk.status).toBe(200);
      expect(aiAsk.body.data.provider).toBe('offline_fallback');

      const rev = await request(app)
        .get('/api/v1/reports/revenue')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(rev.status).toBe(200);
      expect(rev.body.data.totalMrr).toBeGreaterThan(0);
    });

    test('runs all 5 IST cron jobs on-demand via POST /admin/jobs/:name/run', async () => {
      const jobs = ['followupScan', 'escalation', 'meetingReminder', 'healthRecalc', 'dailyDigest'];
      for (const jobName of jobs) {
        const res = await request(app)
          .post(`/api/v1/admin/jobs/${jobName}/run`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data.job).toBe(jobName);
      }
    });

    test('serves Swagger docs at /api/docs and connects authenticated Socket.IO', async () => {
      const docs = await request(app).get('/api/docs.json');
      expect(docs.status).toBe(200);
      expect(docs.body.openapi).toBe('3.0.3');

      const server = http.createServer(app);
      initSocket(server);
      await new Promise((r) => server.listen(0, r));
      const { port } = server.address();

      const connected = await new Promise((resolve, reject) => {
        const sock = ioClient(`http://127.0.0.1:${port}`, {
          transports: ['websocket'],
          reconnection: false,
          auth: { token: adminToken },
        });
        sock.on('connected', (payload) => {
          sock.close();
          resolve(payload);
        });
        sock.on('connect_error', (err) => {
          sock.close();
          reject(err);
        });
      });

      expect(connected.room).toMatch(/^user:/);
      await new Promise((r) => server.close(r));
    });
  });

  describe('Added features and fixes', () => {
    test('rejects invalid JSON with 400 and rejects invoice overpayment', async () => {
      const bad = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad');
      expect(bad.status).toBe(400);
      expect(bad.body.code).toBe('INVALID_JSON');

      const inv = await request(app)
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ clientId: priyaClientId, invoiceNumber: 'INV-OVER-1', amount: 100, currency: 'USD', dueDate: new Date(Date.now() + 86400000).toISOString() });
      expect(inv.status).toBe(201);
      const over = await request(app)
        .post(`/api/v1/invoices/${inv.body.data.id}/pay`)
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ amount: 500 });
      expect(over.status).toBe(400);
    });

    test('forgot and reset password revokes old sessions and sets a new password', async () => {
      const unknown = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'ghost@nowhere.com' });
      expect(unknown.status).toBe(200);
      expect(unknown.body.data).toBeNull();

      const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'client@hudson.com' });
      expect(forgot.status).toBe(200);
      const resetToken = forgot.body.data.resetToken;
      expect(resetToken).toBeTruthy();

      const bad = await request(app).post('/api/v1/auth/reset-password').send({ token: 'x'.repeat(40), newPassword: 'NewPass@123' });
      expect(bad.status).toBe(400);

      const ok = await request(app).post('/api/v1/auth/reset-password').send({ token: resetToken, newPassword: 'NewPass@123' });
      expect(ok.status).toBe(200);

      const reuse = await request(app).post('/api/v1/auth/reset-password').send({ token: resetToken, newPassword: 'Another@123' });
      expect(reuse.status).toBe(400);

      const oldSession = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${clientToken}`);
      expect(oldSession.status).toBe(401);

      const login = await request(app).post('/api/v1/auth/login').send({ email: 'client@hudson.com', password: 'NewPass@123' });
      expect(login.status).toBe(200);
    });

    test('world clock lists only the manager\'s own clients', async () => {
      const res = await request(app).get('/api/v1/scheduler/world-clock').set('Authorization', `Bearer ${priyaToken}`);
      expect(res.status).toBe(200);
      const names = res.body.data.clients.map((c) => c.companyName);
      expect(names).toContain('Hudson Technologies Inc.');
      expect(names).not.toContain('Admin Owned Corp');
      expect(res.body.data.clients[0]).toHaveProperty('inWorkingHours');
    });

    test('nested client contacts, snooze alert, reports, and admin user deactivation', async () => {
      const created = await request(app)
        .post(`/api/v1/clients/${priyaClientId}/contacts`)
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ name: 'Nested Contact', email: 'nested@hudson.com' });
      expect(created.status).toBe(201);
      const listed = await request(app).get(`/api/v1/clients/${priyaClientId}/contacts`).set('Authorization', `Bearer ${priyaToken}`);
      expect(listed.body.data.some((c) => c.name === 'Nested Contact')).toBe(true);
      const foreign = await request(app).get(`/api/v1/clients/${adminClientId}/contacts`).set('Authorization', `Bearer ${priyaToken}`);
      expect(foreign.body.data).toHaveLength(0);
      const foreignCreate = await request(app)
        .post(`/api/v1/clients/${adminClientId}/contacts`)
        .set('Authorization', `Bearer ${priyaToken}`)
        .send({ name: 'Hack', email: 'hack@x.com' });
      expect(foreignCreate.status).toBe(403);

      const alert = await db.Alert.create({ clientId: priyaClientId, ruleKey: 'test_rule', type: 'churn_risk', severity: 'medium', title: 'T', message: 'M' });
      const snz = await request(app).post(`/api/v1/alerts/${alert.id}/snooze`).set('Authorization', `Bearer ${priyaToken}`).send({ hours: 2 });
      expect(snz.status).toBe(200);
      expect(snz.body.data.status).toBe('snoozed');
      const freshClient = await request(app).post('/api/v1/auth/login').send({ email: 'client@hudson.com', password: 'NewPass@123' });
      const snzForeign = await request(app).post(`/api/v1/alerts/${alert.id}/snooze`).set('Authorization', `Bearer ${freshClient.body.data.tokens.accessToken}`).send({ hours: 2 });
      expect(snzForeign.status).toBe(403);

      const weekly = await request(app).get('/api/v1/reports/weekly').set('Authorization', `Bearer ${priyaToken}`);
      expect(weekly.status).toBe(200);
      expect(weekly.body.data.clients.total).toBe(1);
      const perf = await request(app).get('/api/v1/reports/manager-performance').set('Authorization', `Bearer ${priyaToken}`);
      expect(perf.status).toBe(200);
      expect(perf.body.data).toHaveLength(1);

      const mgr = await db.User.create({ name: 'Temp', email: 'temp@clientsphere.in', passwordHash: 'x', role: 'manager' });
      const denied = await request(app).delete(`/api/v1/admin/users/${mgr.id}`).set('Authorization', `Bearer ${priyaToken}`);
      expect(denied.status).toBe(403);
      const del = await request(app).delete(`/api/v1/admin/users/${mgr.id}`).set('Authorization', `Bearer ${adminToken}`);
      expect(del.status).toBe(200);
      expect(del.body.data.isActive).toBe(false);
    });
  });

  test('verify seed.js exports 9 country groups totaling 27 clients', () => {
    const { COUNTRY_GROUPS } = require('../../src/seeders/seed');
    expect(COUNTRY_GROUPS).toHaveLength(9);
    const total = COUNTRY_GROUPS.reduce((s, g) => s + g.clients.length, 0);
    expect(total).toBe(27);
  });
});
