const SLA_HOURS_BY_PRIORITY = Object.freeze({
  critical: 4,
  high: 24,
  medium: 48,
  low: 72,
});

function getSlaHours(priority = 'medium') {
  return SLA_HOURS_BY_PRIORITY[priority] ?? SLA_HOURS_BY_PRIORITY.medium;
}

function computeSlaDueAt(priority = 'medium', createdAt = new Date()) {
  const hours = getSlaHours(priority);
  const start = new Date(createdAt);
  return {
    slaHours: hours,
    slaDueAt: new Date(start.getTime() + hours * 3600000),
  };
}

/**
 * Evaluate issue SLA escalation ladder at ratios 0.75 / 1.0 / 2.0:
 * - ratio < 0.75: Level 0 (on_track)
 * - 0.75 <= ratio < 1.0: Level 1 (warning)
 * - 1.0 <= ratio < 2.0: Level 2 (breach)
 * - ratio >= 2.0: Level 3 (critical_escalation)
 */
function evaluateEscalation(issue, now = new Date()) {
  const createdMs = new Date(issue.createdAt || now).getTime();
  const dueMs = new Date(issue.slaDueAt).getTime();
  const compareMs = issue.resolvedAt ? new Date(issue.resolvedAt).getTime() : new Date(now).getTime();

  const windowMs = Math.max(dueMs - createdMs, 1);
  const elapsedMs = Math.max(compareMs - createdMs, 0);
  const ratio = Number((elapsedMs / windowMs).toFixed(3));
  const isClosed = ['resolved', 'closed'].includes(issue.status);

  let level = 0;
  let stage = 'on_track';

  if (!isClosed) {
    if (ratio >= 2.0) {
      level = 3;
      stage = 'critical_escalation';
    } else if (ratio >= 1.0) {
      level = 2;
      stage = 'breach';
    } else if (ratio >= 0.75) {
      level = 1;
      stage = 'warning';
    }
  } else if (ratio >= 1.0) {
    level = 2;
    stage = 'breached_resolved';
  }

  return {
    ratio,
    level,
    stage,
    slaBreached: ratio >= 1.0,
    remainingHours: Number(((dueMs - compareMs) / 3600000).toFixed(2)),
  };
}

module.exports = {
  SLA_HOURS_BY_PRIORITY,
  getSlaHours,
  computeSlaDueAt,
  evaluateEscalation,
};
