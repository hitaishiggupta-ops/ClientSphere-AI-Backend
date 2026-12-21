const express = require('express');
const rateLimit = require('express-rate-limit');
const { sequelize } = require('../models');
const env = require('../config/env');

const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { attachScope } = require('../middleware/scope');
const { validate } = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const { auditMiddleware } = require('../middleware/audit');
const schemas = require('./schemas');

const authCtrl = require('../controllers/auth.controller');
const clientsCtrl = require('../controllers/clients.controller');
const contactsCtrl = require('../controllers/contacts.controller');
const projectsCtrl = require('../controllers/projects.controller');
const documentsCtrl = require('../controllers/documents.controller');
const interactionsCtrl = require('../controllers/interactions.controller');
const promisesCtrl = require('../controllers/promises.controller');
const schedulerCtrl = require('../controllers/scheduler.controller');
const meetingsCtrl = require('../controllers/meetings.controller');
const alertsCtrl = require('../controllers/alerts.controller');
const dashboardCtrl = require('../controllers/dashboard.controller');
const issuesCtrl = require('../controllers/issues.controller');
const invoicesCtrl = require('../controllers/invoices.controller');
const notificationsCtrl = require('../controllers/notifications.controller');
const aiCtrl = require('../controllers/ai.controller');
const reportsCtrl = require('../controllers/reports.controller');
const portalCtrl = require('../controllers/portal.controller');
const adminCtrl = require('../controllers/admin.controller');

const router = express.Router();

const STAFF = ['admin', 'manager'];

// 20 login attempts per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

// Health check
router.get('/health', async (_req, res) => {
  try {
    await sequelize.authenticate();
    return res.json({
      success: true,
      service: env.appName,
      dialect: env.db.dialect,
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(503).json({
      success: false,
      database: 'disconnected',
      message: err.message,
    });
  }
});

// Auth
router.post('/auth/register', authenticate, requireRole('admin'), validate({ body: schemas.registerSchema }), authCtrl.register);
router.post('/auth/forgot-password', loginLimiter, validate({ body: schemas.forgotPasswordSchema }), authCtrl.forgotPassword);
router.post('/auth/reset-password', loginLimiter, validate({ body: schemas.resetPasswordSchema }), authCtrl.resetPassword);
router.post('/auth/login', loginLimiter, validate({ body: schemas.loginSchema }), authCtrl.login);
router.post('/auth/refresh', validate({ body: schemas.refreshSchema }), authCtrl.refresh);
router.post('/auth/logout', authenticate, authCtrl.logout);
router.get('/auth/me', authenticate, authCtrl.me);
router.post('/auth/change-password', authenticate, validate({ body: schemas.changePasswordSchema }), authCtrl.changePassword);

// Authenticated + Scoped routes
router.use(authenticate, attachScope);

// Clients
router.get('/clients', requireRole(...STAFF), clientsCtrl.list);
router.get('/clients/:id', requireRole(...STAFF), clientsCtrl.getOne);
router.get('/clients/:id/summary', requireRole(...STAFF), clientsCtrl.summary);
router.post('/clients', requireRole(...STAFF), validate({ body: schemas.createClientSchema }), auditMiddleware('clients', 'CREATE'), clientsCtrl.create);
router.patch('/clients/:id', requireRole(...STAFF), validate({ body: schemas.updateClientSchema }), auditMiddleware('clients', 'UPDATE'), clientsCtrl.update);
router.put('/clients/:id', requireRole(...STAFF), validate({ body: schemas.updateClientSchema }), auditMiddleware('clients', 'UPDATE'), clientsCtrl.update);
router.delete('/clients/:id', requireRole('admin', 'manager'), auditMiddleware('clients', 'DELETE'), clientsCtrl.remove);
router.post('/clients/:id/recalculate-health', requireRole(...STAFF), clientsCtrl.recalculateHealth);

// Contacts
router.get('/clients/:id/contacts', requireRole(...STAFF), contactsCtrl.listForClient);
router.post('/clients/:id/contacts', requireRole(...STAFF), validate({ body: schemas.createClientContactSchema }), contactsCtrl.createForClient);
router.get('/contacts', requireRole(...STAFF), contactsCtrl.list);
router.post('/contacts', requireRole(...STAFF), validate({ body: schemas.createContactSchema }), contactsCtrl.create);
router.patch('/contacts/:id', requireRole(...STAFF), validate({ body: schemas.updateContactSchema }), contactsCtrl.update);
router.delete('/contacts/:id', requireRole(...STAFF), contactsCtrl.remove);

// Projects & Milestones
router.get('/projects', requireRole(...STAFF), projectsCtrl.list);
router.get('/projects/:id', requireRole(...STAFF), projectsCtrl.getOne);
router.post('/projects', requireRole(...STAFF), validate({ body: schemas.createProjectSchema }), auditMiddleware('projects', 'CREATE'), projectsCtrl.create);
router.patch('/projects/:id', requireRole(...STAFF), validate({ body: schemas.updateProjectSchema }), auditMiddleware('projects', 'UPDATE'), projectsCtrl.update);
router.put('/projects/:id', requireRole(...STAFF), validate({ body: schemas.updateProjectSchema }), auditMiddleware('projects', 'UPDATE'), projectsCtrl.update);
router.delete('/projects/:id', requireRole('admin', 'manager'), auditMiddleware('projects', 'DELETE'), projectsCtrl.remove);
router.post('/projects/:id/milestones', requireRole(...STAFF), validate({ body: schemas.createMilestoneSchema }), projectsCtrl.addMilestone);
router.patch('/projects/milestones/:milestoneId', requireRole(...STAFF), validate({ body: schemas.updateMilestoneSchema }), projectsCtrl.updateMilestone);

// Documents
router.get('/documents', requireRole(...STAFF), documentsCtrl.list);
router.post('/documents/upload', requireRole(...STAFF), upload.single('file'), documentsCtrl.uploadFile);
router.get('/documents/:id/download', documentsCtrl.download);
router.delete('/documents/:id', requireRole('admin', 'manager'), documentsCtrl.remove);

// Interactions
router.get('/interactions', requireRole(...STAFF), interactionsCtrl.list);
router.post('/interactions', requireRole(...STAFF), validate({ body: schemas.createInteractionSchema }), interactionsCtrl.create);
router.delete('/interactions/:id', requireRole('admin', 'manager'), interactionsCtrl.remove);

// Promises
router.get('/promises', requireRole(...STAFF), promisesCtrl.list);
router.post('/promises', requireRole(...STAFF), validate({ body: schemas.createPromiseSchema }), promisesCtrl.create);
router.patch('/promises/:id', requireRole(...STAFF), validate({ body: schemas.updatePromiseSchema }), promisesCtrl.update);
router.delete('/promises/:id', requireRole('admin', 'manager'), promisesCtrl.remove);

// Scheduler & Meetings
router.get('/scheduler/world-clock', requireRole(...STAFF), schedulerCtrl.worldClock);
router.post('/scheduler/slots', requireRole(...STAFF), validate({ body: schemas.slotFinderSchema }), schedulerCtrl.getSlots);
router.get('/meetings', requireRole(...STAFF), meetingsCtrl.list);
router.post('/meetings', requireRole(...STAFF), validate({ body: schemas.createMeetingSchema }), meetingsCtrl.create);
router.patch('/meetings/:id', requireRole(...STAFF), validate({ body: schemas.updateMeetingSchema }), meetingsCtrl.update);
router.delete('/meetings/:id', requireRole(...STAFF), meetingsCtrl.remove);

// Alerts
router.get('/alerts', requireRole(...STAFF), alertsCtrl.list);
router.post('/alerts/:id/dismiss', requireRole(...STAFF), alertsCtrl.dismiss);
router.post('/alerts/:id/snooze', requireRole(...STAFF), validate({ body: schemas.snoozeAlertSchema }), alertsCtrl.snooze);
router.post('/alerts/:id/resolve', requireRole(...STAFF), alertsCtrl.resolve);
router.post('/alerts/scan/:clientId', requireRole(...STAFF), alertsCtrl.scanClient);

// Dashboard
router.get('/dashboard', requireRole(...STAFF), dashboardCtrl.getDashboard);

// Issues
router.get('/issues', requireRole(...STAFF), issuesCtrl.list);
router.get('/issues/:id', requireRole(...STAFF), issuesCtrl.getOne);
router.post('/issues', validate({ body: schemas.createIssueSchema }), issuesCtrl.create);
router.patch('/issues/:id', requireRole(...STAFF), validate({ body: schemas.updateIssueSchema }), issuesCtrl.update);
router.post('/issues/:id/comments', validate({ body: schemas.createIssueCommentSchema }), issuesCtrl.addComment);

// Invoices
router.get('/invoices', requireRole(...STAFF), invoicesCtrl.list);
router.post('/invoices', requireRole(...STAFF), validate({ body: schemas.createInvoiceSchema }), auditMiddleware('invoices', 'CREATE'), invoicesCtrl.create);
router.patch('/invoices/:id', requireRole(...STAFF), validate({ body: schemas.updateInvoiceSchema }), auditMiddleware('invoices', 'UPDATE'), invoicesCtrl.update);
router.post('/invoices/:id/pay', requireRole(...STAFF), validate({ body: schemas.payInvoiceSchema }), auditMiddleware('invoices', 'PAY'), invoicesCtrl.pay);
router.delete('/invoices/:id', requireRole('admin', 'manager'), auditMiddleware('invoices', 'DELETE'), invoicesCtrl.remove);

// Notifications
router.get('/notifications', notificationsCtrl.list);
router.patch('/notifications/read-all', notificationsCtrl.markAllRead);
router.patch('/notifications/:id/read', notificationsCtrl.markRead);

// AI
router.get('/ai/status', requireRole(...STAFF), aiCtrl.status);
router.post('/ai/clients/:id/summarize', requireRole(...STAFF), aiCtrl.summarizeClient);
router.post('/ai/email-draft', requireRole(...STAFF), validate({ body: schemas.aiEmailDraftSchema }), aiCtrl.draftEmail);
router.post('/ai/ask', requireRole(...STAFF), validate({ body: schemas.aiAskSchema }), aiCtrl.ask);

// Reports
router.get('/reports/weekly', requireRole(...STAFF), reportsCtrl.weekly);
router.get('/reports/manager-performance', requireRole(...STAFF), reportsCtrl.managerPerformance);
router.get('/reports/health-trends', requireRole(...STAFF), reportsCtrl.healthTrends);
router.get('/reports/sla-compliance', requireRole(...STAFF), reportsCtrl.slaCompliance);
router.get('/reports/revenue', requireRole(...STAFF), reportsCtrl.revenue);

// Client Portal (strictly hides is_internal comments and non-public documents)
router.get('/portal/overview', requireRole('client'), portalCtrl.overview);
router.get('/portal/projects', requireRole('client'), portalCtrl.projects);
router.get('/portal/invoices', requireRole('client'), portalCtrl.invoices);
router.get('/portal/documents', requireRole('client'), portalCtrl.documents);
router.get('/portal/issues', requireRole('client'), portalCtrl.issues);
router.get('/portal/issues/:id/comments', requireRole('client'), portalCtrl.issueComments);

// Admin
router.get('/admin/users', requireRole('admin'), adminCtrl.listUsers);
router.post('/admin/users', requireRole('admin'), validate({ body: schemas.createUserSchema }), adminCtrl.createUser);
router.patch('/admin/users/:id', requireRole('admin'), validate({ body: schemas.updateUserSchema }), adminCtrl.updateUser);
router.delete('/admin/users/:id', requireRole('admin'), adminCtrl.deleteUser);
router.get('/admin/settings', requireRole('admin'), adminCtrl.getSettings);
router.put('/admin/settings/:key', requireRole('admin'), validate({ body: schemas.updateSettingSchema }), auditMiddleware('settings', 'UPDATE'), adminCtrl.updateSetting);
router.get('/admin/holidays', requireRole('admin', 'manager'), adminCtrl.listHolidays);
router.post('/admin/holidays', requireRole('admin'), validate({ body: schemas.createHolidaySchema }), adminCtrl.createHoliday);
router.delete('/admin/holidays/:id', requireRole('admin'), adminCtrl.deleteHoliday);
router.get('/admin/audit-logs', requireRole('admin'), adminCtrl.listAuditLogs);
router.get('/admin/jobs', requireRole('admin'), adminCtrl.getJobs);
router.post('/admin/jobs/:name/run', requireRole('admin'), adminCtrl.runJobEndpoint);

module.exports = router;
