const { Op } = require('sequelize');
const { Alert, Client, Invoice, Issue, ClientPromise, Interaction, Project, Milestone } = require('../models');

const DISMISS_COOLDOWN_DAYS = 7;

/**
 * 8 deterministic follow-up rules evaluated against a client's domain state.
 */
function evaluateFollowupRules(
  {
    client = {},
    invoices = [],
    issues = [],
    promises = [],
    interactions = [],
    milestones = [],
  },
  now = new Date()
) {
  const nowMs = new Date(now).getTime();
  const triggered = [];

  // Rule 1: Overdue invoice
  const overdueInv = invoices.filter((i) => i.status === 'overdue' || (i.status === 'sent' && new Date(i.dueDate).getTime() < nowMs));
  if (overdueInv.length > 0) {
    triggered.push({
      ruleKey: 'overdue_invoice',
      type: 'invoice_overdue',
      severity: 'high',
      title: `Overdue invoice(s) for ${client.companyName}`,
      message: `${overdueInv.length} invoice(s) past due date.`,
    });
  }

  // Rule 2: Critical health (< 50)
  if (Number(client.healthScore ?? 75) < 50) {
    triggered.push({
      ruleKey: 'health_at_risk',
      type: 'health_drop',
      severity: 'critical',
      title: `Client health critical: ${client.companyName}`,
      message: `Health score dropped to ${client.healthScore}/100 (At risk).`,
    });
  }

  // Rule 3: Needs attention health (50 - 74)
  if (Number(client.healthScore ?? 75) >= 50 && Number(client.healthScore ?? 75) < 75) {
    triggered.push({
      ruleKey: 'health_needs_attention',
      type: 'health_drop',
      severity: 'medium',
      title: `Client needs attention: ${client.companyName}`,
      message: `Health score is ${client.healthScore}/100 (Needs attention).`,
    });
  }

  // Rule 4: Open SLA breach
  const breached = issues.filter((i) => !['resolved', 'closed'].includes(i.status) && i.slaBreached);
  if (breached.length > 0) {
    triggered.push({
      ruleKey: 'sla_breach_open',
      type: 'sla_breach',
      severity: 'critical',
      title: `Open SLA breach(es) for ${client.companyName}`,
      message: `${breached.length} open issue(s) have breached SLA.`,
    });
  }

  // Rule 5: Overdue promise
  const overduePromises = promises.filter(
    (p) => p.status === 'overdue' || (p.status === 'open' && new Date(p.dueDateUtc).getTime() < nowMs)
  );
  if (overduePromises.length > 0) {
    triggered.push({
      ruleKey: 'overdue_promise',
      type: 'promise_overdue',
      severity: 'high',
      title: `Overdue commitment(s) for ${client.companyName}`,
      message: `${overduePromises.length} client promise(s) past due.`,
    });
  }

  // Rule 6: 14-day interaction gap
  if (client.lastInteractionAt) {
    const gapDays = (nowMs - new Date(client.lastInteractionAt).getTime()) / 86400000;
    if (gapDays >= 14) {
      triggered.push({
        ruleKey: 'interaction_gap_14d',
        type: 'interaction_gap',
        severity: 'medium',
        title: `Engagement gap (${Math.floor(gapDays)}d): ${client.companyName}`,
        message: `No logged interaction in ${Math.floor(gapDays)} days.`,
      });
    }
  }

  // Rule 7: Negative sentiment trend
  const recentNeg = interactions.filter(
    (i) => i.sentimentLabel === 'negative' && (nowMs - new Date(i.occurredAt || i.createdAt).getTime()) / 86400000 <= 30
  );
  if (recentNeg.length > 0) {
    triggered.push({
      ruleKey: 'negative_sentiment_trend',
      type: 'sentiment_drop',
      severity: 'high',
      title: `Negative sentiment detected: ${client.companyName}`,
      message: `${recentNeg.length} negative interaction(s) in the last 30 days.`,
    });
  }

  // Rule 8: Delayed project milestone
  const delayedMilestones = milestones.filter((m) => m.status === 'delayed');
  if (delayedMilestones.length > 0) {
    triggered.push({
      ruleKey: 'delayed_milestone',
      type: 'milestone_delay',
      severity: 'medium',
      title: `Delayed milestone(s) for ${client.companyName}`,
      message: `${delayedMilestones.length} project milestone(s) marked delayed.`,
    });
  }

  return triggered;
}

/**
 * Sync alerts for a client:
 * - No duplicate open alerts for (clientId, ruleKey)
 * - Respect 7-day dismiss cooldown
 * - Auto-resolve open alerts when rule no longer triggers
 */
async function syncClientAlerts(clientId, now = new Date()) {
  const client = await Client.findByPk(clientId);
  if (!client) return null;

  const [invoices, issues, promises, interactions, projects, existingAlerts] = await Promise.all([
    Invoice.findAll({ where: { clientId } }),
    Issue.findAll({ where: { clientId } }),
    ClientPromise.findAll({ where: { clientId } }),
    Interaction.findAll({ where: { clientId } }),
    Project.findAll({ where: { clientId }, include: [{ model: Milestone, as: 'milestones' }] }),
    Alert.findAll({ where: { clientId } }),
  ]);

  const milestones = projects.flatMap((p) => (p.milestones || []).map((m) => m.toJSON()));
  const triggered = evaluateFollowupRules(
    {
      client: client.toJSON(),
      invoices: invoices.map((i) => i.toJSON()),
      issues: issues.map((i) => i.toJSON()),
      promises: promises.map((p) => p.toJSON()),
      interactions: interactions.map((i) => i.toJSON()),
      milestones,
    },
    now
  );

  const triggeredKeys = new Set(triggered.map((t) => t.ruleKey));
  const cooldownCutoff = new Date(new Date(now).getTime() - DISMISS_COOLDOWN_DAYS * 86400000);

  let createdCount = 0;
  let resolvedCount = 0;

  // Re-open alerts whose snooze time has passed
  for (const alert of existingAlerts) {
    if (alert.status === 'snoozed' && alert.snoozedUntil && new Date(alert.snoozedUntil) <= new Date(now)) {
      await alert.update({ status: 'open', snoozedUntil: null });
    }
  }

  // Auto-resolve open alerts whose rule is no longer triggered
  for (const alert of existingAlerts) {
    if (alert.status === 'open' && alert.ruleKey && !triggeredKeys.has(alert.ruleKey)) {
      await alert.update({ status: 'resolved', isResolved: true, resolvedAt: now });
      resolvedCount += 1;
    }
  }

  // Create new alerts unless duplicate open or recently dismissed (< 7 days)
  for (const rule of triggered) {
    const hasOpen = existingAlerts.some((a) => a.ruleKey === rule.ruleKey && (a.status === 'open' || a.status === 'snoozed'));
    if (hasOpen) continue;

    const recentlyDismissed = existingAlerts.some(
      (a) => a.ruleKey === rule.ruleKey && a.status === 'dismissed' && a.dismissedAt && new Date(a.dismissedAt) > cooldownCutoff
    );
    if (recentlyDismissed) continue;

    await Alert.create({
      clientId: client.id,
      ruleKey: rule.ruleKey,
      type: rule.type,
      severity: rule.severity,
      status: 'open',
      title: rule.title,
      message: rule.message,
      isResolved: false,
    });
    createdCount += 1;
  }

  return { clientId: client.id, triggeredCount: triggered.length, createdCount, resolvedCount };
}

module.exports = {
  DISMISS_COOLDOWN_DAYS,
  evaluateFollowupRules,
  syncClientAlerts,
};
