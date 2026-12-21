const { Client, Interaction, Invoice, Issue, Project, Milestone, ClientPromise, HealthHistory } = require('../models');

/**
 * Pure Client Health Score calculation with 7 weighted factors totaling 100.
 * Bands:
 * - 75–100: Healthy
 * - 50–74:  Needs attention
 * - 0–49:   At risk
 */
function computeHealthScore(
  {
    client = {},
    interactions = [],
    invoices = [],
    issues = [],
    milestones = [],
    promises = [],
  },
  now = new Date()
) {
  const nowMs = new Date(now).getTime();
  const reasons = [];

  // 1. Interaction Recency (max 20)
  const lastTouch = client.lastInteractionAt
    ? new Date(client.lastInteractionAt)
    : interactions.length
      ? new Date(Math.max(...interactions.map((i) => new Date(i.occurredAt || i.createdAt).getTime())))
      : null;

  let interactionRecency = 10;
  if (lastTouch) {
    const days = Math.max(0, (nowMs - lastTouch.getTime()) / 86400000);
    if (days <= 7) {
      interactionRecency = 20;
    } else if (days <= 14) {
      interactionRecency = 15;
    } else if (days <= 30) {
      interactionRecency = 10;
      reasons.push(`No interaction in ${Math.floor(days)} days`);
    } else {
      interactionRecency = 3;
      reasons.push(`Severe engagement gap (${Math.floor(days)} days since last contact)`);
    }
  } else {
    reasons.push('No logged client interactions yet');
  }

  // 2. Interaction Sentiment (max 15)
  let interactionSentiment = 11;
  if (interactions.length > 0) {
    const avg = interactions.reduce((s, i) => s + Number(i.sentimentScore || 0), 0) / interactions.length;
    interactionSentiment = Math.round(((avg + 1) / 2) * 15);
    if (avg < -0.2) reasons.push('Recent interaction sentiment is negative');
  }

  // 3. Payment Timeliness (max 20)
  let paymentTimeliness = 18;
  if (invoices.length > 0) {
    const overdue = invoices.filter((inv) => inv.status === 'overdue' || (inv.status === 'sent' && new Date(inv.dueDate).getTime() < nowMs)).length;
    const paid = invoices.filter((inv) => inv.status === 'paid').length;
    const overdueRatio = overdue / invoices.length;
    const paidRatio = paid / invoices.length;
    paymentTimeliness = Math.max(0, Math.min(20, Math.round(15 + paidRatio * 5 - overdueRatio * 20)));
    if (overdue > 0) reasons.push(`${overdue} overdue invoice(s) impacting payment score`);
  }

  // 4. Issue / SLA Health (max 15)
  let issueSlaHealth = 15;
  const openIssues = issues.filter((i) => !['resolved', 'closed'].includes(i.status));
  const breached = openIssues.filter((i) => i.slaBreached).length;
  const criticalHigh = openIssues.filter((i) => ['critical', 'high'].includes(i.priority)).length;
  if (openIssues.length > 0) {
    issueSlaHealth = Math.max(0, 15 - breached * 6 - criticalHigh * 3 - openIssues.length);
    if (breached > 0) reasons.push(`${breached} open issue(s) with SLA breach`);
    if (criticalHigh > 0) reasons.push(`${criticalHigh} open high/critical issue(s)`);
  }

  // 5. Milestone / Delivery Progress (max 10)
  let milestoneDelivery = 9;
  if (milestones.length > 0) {
    const delayed = milestones.filter((m) => m.status === 'delayed').length;
    const completed = milestones.filter((m) => m.status === 'completed').length;
    milestoneDelivery = Math.max(0, Math.min(10, Math.round(7 + (completed / milestones.length) * 3 - delayed * 4)));
    if (delayed > 0) reasons.push(`${delayed} delayed project milestone(s)`);
  }

  // 6. Promise Fulfillment (max 10)
  let promiseFulfillment = 10;
  if (promises.length > 0) {
    const overduePromises = promises.filter(
      (p) => p.status === 'overdue' || (p.status === 'open' && new Date(p.dueDateUtc).getTime() < nowMs)
    ).length;
    promiseFulfillment = Math.max(0, 10 - overduePromises * 4);
    if (overduePromises > 0) reasons.push(`${overduePromises} overdue commitment(s)/promise(s)`);
  }

  // 7. Engagement Frequency (max 10) — interactions in last 30 days
  const recentCount = interactions.filter(
    (i) => (nowMs - new Date(i.occurredAt || i.createdAt).getTime()) / 86400000 <= 30
  ).length;
  const engagementFrequency = Math.min(10, 4 + recentCount * 2);
  if (recentCount === 0 && interactions.length > 0) {
    reasons.push('Zero touchpoints logged in the past 30 days');
  }

  const factors = {
    interactionRecency,   // /20
    interactionSentiment, // /15
    paymentTimeliness,    // /20
    issueSlaHealth,       // /15
    milestoneDelivery,    // /10
    promiseFulfillment,   // /10
    engagementFrequency,  // /10
  };

  const score = Math.max(
    0,
    Math.min(100, Object.values(factors).reduce((sum, v) => sum + v, 0))
  );

  let band = 'Healthy';
  if (score < 50) band = 'At risk';
  else if (score < 75) band = 'Needs attention';

  if (reasons.length === 0) {
    reasons.push('All 7 health dimensions are performing within target thresholds');
  }

  return { score, band, factors, reasons };
}

async function recalculateClientHealth(clientId, now = new Date()) {
  const client = await Client.findByPk(clientId);
  if (!client) return null;

  const [interactions, invoices, issues, projects, promises] = await Promise.all([
    Interaction.findAll({ where: { clientId } }),
    Invoice.findAll({ where: { clientId } }),
    Issue.findAll({ where: { clientId } }),
    Project.findAll({ where: { clientId }, include: [{ model: Milestone, as: 'milestones' }] }),
    ClientPromise.findAll({ where: { clientId } }),
  ]);

  const milestones = projects.flatMap((p) => (p.milestones || []).map((m) => m.toJSON()));
  const result = computeHealthScore(
    {
      client: client.toJSON(),
      interactions: interactions.map((i) => i.toJSON()),
      invoices: invoices.map((i) => i.toJSON()),
      issues: issues.map((i) => i.toJSON()),
      milestones,
      promises: promises.map((p) => p.toJSON()),
    },
    now
  );

  const churnRiskScore = Math.max(0, Math.min(100, Math.round(100 - result.score)));
  await client.update({
    healthScore: result.score,
    churnRiskScore,
  });

  await HealthHistory.create({
    clientId: client.id,
    healthScore: result.score,
    churnRiskScore,
    breakdown: result.factors,
    recordedAt: now,
  });

  return { clientId: client.id, ...result, churnRiskScore };
}

module.exports = {
  computeHealthScore,
  recalculateClientHealth,
};
