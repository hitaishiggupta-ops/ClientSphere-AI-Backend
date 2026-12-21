const cron = require('node-cron');
const { Op } = require('sequelize');
const env = require('../config/env');
const logger = require('../utils/logger');
const { Client, Issue, User, Alert, Invoice } = require('../models');
const { syncClientAlerts } = require('../services/followupRules.service');
const { evaluateEscalation } = require('../services/escalation.service');
const { processUpcomingReminders } = require('../services/reminder.service');
const { recalculateClientHealth } = require('../services/healthScore.service');
const { createNotification } = require('../services/notification.service');
const { sendEmail } = require('../services/email.service');

const IST_TIMEZONE = 'Asia/Kolkata';

async function runFollowupScan() {
  const clients = await Client.findAll({ attributes: ['id'] });
  let created = 0;
  let resolved = 0;
  for (const c of clients) {
    const res = await syncClientAlerts(c.id);
    if (res) {
      created += res.createdCount;
      resolved += res.resolvedCount;
    }
  }
  return { job: 'followupScan', clientsScanned: clients.length, alertsCreated: created, alertsResolved: resolved };
}

async function runEscalation() {
  const now = new Date();
  const openIssues = await Issue.findAll({
    where: { status: { [Op.in]: ['open', 'in_progress', 'waiting_client'] } },
  });

  let warnings = 0;
  let breaches = 0;
  let criticals = 0;

  for (const issue of openIssues) {
    const esc = evaluateEscalation(issue.toJSON(), now);
    if (esc.level >= 2 && !issue.slaBreached) {
      await issue.update({ slaBreached: true });
      breaches += 1;
      if (issue.assigneeId) {
        await createNotification({
          userId: issue.assigneeId,
          type: 'sla_breach',
          title: `SLA Breach: ${issue.issueNumber}`,
          message: `Issue "${issue.title}" has breached its SLA.`,
          entityType: 'issue',
          entityId: issue.id,
        });
      }
    } else if (esc.level === 1) {
      warnings += 1;
    }
    if (esc.level === 3) {
      criticals += 1;
    }
  }

  return { job: 'escalation', scanned: openIssues.length, warnings, breaches, criticalEscalations: criticals };
}

async function runMeetingReminder() {
  const result = await processUpcomingReminders(new Date(), 60);
  return { job: 'meetingReminder', ...result };
}

async function runHealthRecalc() {
  const clients = await Client.findAll({ attributes: ['id'] });
  let updated = 0;
  for (const c of clients) {
    const res = await recalculateClientHealth(c.id);
    if (res) updated += 1;
  }
  return { job: 'healthRecalc', clientsRecalculated: updated };
}

async function runDailyDigest() {
  const [atRiskClients, openAlerts, overdueInvoices, openIssues] = await Promise.all([
    Client.count({ where: { healthScore: { [Op.lt]: 50 } } }),
    Alert.count({ where: { status: 'open' } }),
    Invoice.count({ where: { status: 'overdue' } }),
    Issue.count({ where: { status: { [Op.in]: ['open', 'in_progress', 'waiting_client'] } } }),
  ]);

  const summary = { atRiskClients, openAlerts, overdueInvoices, openIssues };
  const admins = await User.findAll({ where: { role: { [Op.in]: ['admin', 'manager'] }, isActive: true } });

  for (const admin of admins) {
    await createNotification({
      userId: admin.id,
      type: 'daily_digest',
      title: 'Daily Executive Digest (IST)',
      message: `At-Risk Clients: ${atRiskClients}, Open Alerts: ${openAlerts}, Overdue Invoices: ${overdueInvoices}, Open Issues: ${openIssues}.`,
    });
    await sendEmail({
      to: admin.email,
      subject: 'ClientSphere AI — Daily Digest',
      text: JSON.stringify(summary),
    });
  }

  return { job: 'dailyDigest', recipients: admins.length, summary };
}

const JOB_DEFINITIONS = {
  followupScan: { schedule: '*/30 * * * *', runner: runFollowupScan, lastRunAt: null, lastResult: null },
  escalation: { schedule: '*/15 * * * *', runner: runEscalation, lastRunAt: null, lastResult: null },
  meetingReminder: { schedule: '*/10 * * * *', runner: runMeetingReminder, lastRunAt: null, lastResult: null },
  healthRecalc: { schedule: '0 */6 * * *', runner: runHealthRecalc, lastRunAt: null, lastResult: null },
  dailyDigest: { schedule: '0 8 * * *', runner: runDailyDigest, lastRunAt: null, lastResult: null },
};

const JOB_NAMES = Object.keys(JOB_DEFINITIONS);
const activeTasks = [];

async function runJob(name) {
  const def = JOB_DEFINITIONS[name];
  if (!def) throw new Error(`Unknown job: ${name}`);
  const result = await def.runner();
  def.lastRunAt = new Date().toISOString();
  def.lastResult = result;
  logger.info(`Cron job '${name}' finished`, result);
  return result;
}

function startJobs() {
  if (!env.cron.enabled) {
    logger.info('Cron jobs disabled by configuration');
    return [];
  }

  Object.entries(JOB_DEFINITIONS).forEach(([name, def]) => {
    const task = cron.schedule(
      def.schedule,
      () => {
        runJob(name).catch((err) => logger.error(`Cron '${name}' failed`, { error: err.message }));
      },
      { scheduled: true, timezone: IST_TIMEZONE }
    );
    activeTasks.push(task);
    logger.info(`Scheduled IST cron job: ${name} (${def.schedule} ${IST_TIMEZONE})`);
  });

  return activeTasks;
}

function stopJobs() {
  while (activeTasks.length > 0) {
    activeTasks.pop().stop();
  }
}

function listJobs() {
  return Object.entries(JOB_DEFINITIONS).map(([name, def]) => ({
    name,
    schedule: def.schedule,
    timezone: IST_TIMEZONE,
    lastRunAt: def.lastRunAt,
    lastResult: def.lastResult,
  }));
}

module.exports = {
  IST_TIMEZONE,
  JOB_NAMES,
  runJob,
  startJobs,
  stopJobs,
  listJobs,
};
