const { isWithinBusinessHours } = require('../utils/timezone');

const PRIORITY_WEIGHTS = Object.freeze({
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
});

/**
 * Compute Attention Priority Score:
 * A = sum(w_priority) + 0.3*(100 - H) + 15*inHours + min(d, 14)
 */
function computeAttentionScore(
  {
    client = {},
    openIssues = [],
    openPromises = [],
  },
  now = new Date()
) {
  const issueWeightSum = openIssues.reduce((sum, issue) => {
    return sum + (PRIORITY_WEIGHTS[issue.priority] ?? PRIORITY_WEIGHTS.medium);
  }, 0);

  const promiseWeightSum = openPromises.reduce((sum, p) => {
    const isOverdue = p.status === 'overdue' || new Date(p.dueDateUtc).getTime() < new Date(now).getTime();
    return sum + (isOverdue ? PRIORITY_WEIGHTS.high : PRIORITY_WEIGHTS.low);
  }, 0);

  const wPrioritySum = issueWeightSum + promiseWeightSum;
  const H = Number(client.healthScore ?? 75);
  const inHours = isWithinBusinessHours(now, client.timezone || 'UTC') ? 1 : 0;

  let d = 0;
  if (client.lastInteractionAt) {
    d = Math.max(0, Math.floor((new Date(now).getTime() - new Date(client.lastInteractionAt).getTime()) / 86400000));
  } else {
    d = 14;
  }
  const cappedDays = Math.min(d, 14);

  const score = Number((wPrioritySum + 0.3 * (100 - H) + 15 * inHours + cappedDays).toFixed(2));

  return {
    attentionScore: score,
    components: {
      wPrioritySum,
      healthPenalty: Number((0.3 * (100 - H)).toFixed(2)),
      inHoursBonus: 15 * inHours,
      inHours: Boolean(inHours),
      daysSinceInteraction: d,
      cappedDays,
    },
  };
}

function rankClientsByAttention(clientBundles = [], now = new Date()) {
  return clientBundles
    .map((bundle) => ({
      clientId: bundle.client.id,
      companyName: bundle.client.companyName,
      timezone: bundle.client.timezone,
      ...computeAttentionScore(bundle, now),
    }))
    .sort((a, b) => b.attentionScore - a.attentionScore);
}

module.exports = {
  PRIORITY_WEIGHTS,
  computeAttentionScore,
  rankClientsByAttention,
};
