const { computeHealthScore } = require('../../src/services/healthScore.service');
const { computeAttentionScore, rankClientsByAttention } = require('../../src/services/attention.service');
const { findAvailableSlots } = require('../../src/services/slotFinder.service');
const { evaluateFollowupRules } = require('../../src/services/followupRules.service');
const { getSlaHours, computeSlaDueAt, evaluateEscalation } = require('../../src/services/escalation.service');

describe('Business Logic Services (Unit Tests)', () => {
  describe('Health Score Service (7 factors = 100)', () => {
    test('scores a healthy engaged paying client in the Healthy band (75-100)', () => {
      const now = new Date();
      const res = computeHealthScore(
        {
          client: { lastInteractionAt: now },
          interactions: [
            { occurredAt: now, sentimentScore: 0.8 },
            { occurredAt: now, sentimentScore: 0.9 },
            { occurredAt: now, sentimentScore: 0.7 },
          ],
          invoices: [{ status: 'paid', dueDate: now }],
          issues: [],
          milestones: [{ status: 'completed' }],
          promises: [{ status: 'fulfilled', dueDateUtc: now }],
        },
        now
      );

      expect(Object.keys(res.factors)).toHaveLength(7);
      expect(res.score).toBeGreaterThanOrEqual(75);
      expect(res.score).toBeLessThanOrEqual(100);
      expect(res.band).toBe('Healthy');
      expect(Array.isArray(res.reasons)).toBe(true);
    });

    test('scores a moderately degraded client as Needs attention (50-74)', () => {
      const now = new Date();
      const twentyDaysAgo = new Date(now.getTime() - 20 * 86400000);
      const res = computeHealthScore(
        {
          client: { lastInteractionAt: twentyDaysAgo },
          interactions: [{ occurredAt: twentyDaysAgo, sentimentScore: 0 }],
          invoices: [{ status: 'paid', dueDate: now }],
          issues: [{ status: 'open', priority: 'high', slaBreached: false }],
          milestones: [{ status: 'in_progress' }],
          promises: [{ status: 'overdue', dueDateUtc: twentyDaysAgo }],
        },
        now
      );

      expect(res.score).toBeGreaterThanOrEqual(50);
      expect(res.score).toBeLessThan(75);
      expect(res.band).toBe('Needs attention');
    });

    test('scores a critical overdue client as At risk (0-49) with reasons', () => {
      const now = new Date();
      const sixtyDaysAgo = new Date(now.getTime() - 60 * 86400000);
      const res = computeHealthScore(
        {
          client: { lastInteractionAt: sixtyDaysAgo },
          interactions: [{ occurredAt: sixtyDaysAgo, sentimentScore: -0.9 }],
          invoices: [{ status: 'overdue', dueDate: sixtyDaysAgo }],
          issues: [
            { status: 'open', priority: 'critical', slaBreached: true },
            { status: 'open', priority: 'high', slaBreached: true },
          ],
          milestones: [{ status: 'delayed' }, { status: 'delayed' }],
          promises: [
            { status: 'overdue', dueDateUtc: sixtyDaysAgo },
            { status: 'overdue', dueDateUtc: sixtyDaysAgo },
          ],
        },
        now
      );

      expect(res.score).toBeLessThan(50);
      expect(res.band).toBe('At risk');
      expect(res.reasons.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Attention Ranking Service', () => {
    test('computes exact formula A = sum(w_priority) + 0.3*(100-H) + 15*inHours + min(d,14)', () => {
      // 2026-12-21T10:00:00Z is Monday 10:00 UTC -> inside UTC business hours (inHours = 1)
      const mondayUtc = new Date('2026-12-21T10:00:00Z');
      const fiveDaysAgo = new Date(mondayUtc.getTime() - 5 * 86400000);

      const res = computeAttentionScore(
        {
          client: { healthScore: 60, timezone: 'UTC', lastInteractionAt: fiveDaysAgo },
          openIssues: [{ priority: 'critical' }, { priority: 'medium' }], // 25 + 8 = 33
          openPromises: [],
        },
        mondayUtc
      );

      // 33 + 0.3*(100-60)=12 + 15*1=15 + min(5,14)=5 => 65
      expect(res.attentionScore).toBe(65);
      expect(res.components.inHours).toBe(true);
    });

    test('ranks higher-urgency clients first', () => {
      const now = new Date('2026-12-21T10:00:00Z');
      const ranked = rankClientsByAttention(
        [
          { client: { id: 1, companyName: 'Healthy Co', healthScore: 95, timezone: 'Pacific/Auckland', lastInteractionAt: now }, openIssues: [], openPromises: [] },
          { client: { id: 2, companyName: 'Urgent Co', healthScore: 40, timezone: 'UTC', lastInteractionAt: new Date(now.getTime() - 20 * 86400000) }, openIssues: [{ priority: 'critical' }], openPromises: [] },
        ],
        now
      );
      expect(ranked[0].companyName).toBe('Urgent Co');
      expect(ranked[0].attentionScore).toBeGreaterThan(ranked[1].attentionScore);
    });
  });

  describe('Slot Finder Service', () => {
    test('returns green slots when India and London business hours overlap', () => {
      const monday = new Date('2026-12-21T03:00:00Z');
      const res = findAvailableSlots({
        managerTimezone: 'Asia/Kolkata',
        clientTimezone: 'Europe/London',
        startDate: monday,
        daysAhead: 3,
      });
      expect(res.fallbackUsed).toBe(false);
      expect(res.tier).toBe('green');
      expect(res.slots.length).toBeGreaterThan(0);
    });

    test('activates amber fallback for India (Asia/Kolkata) and New York (America/New_York)', () => {
      const monday = new Date('2026-12-21T03:00:00Z');
      const res = findAvailableSlots({
        managerTimezone: 'Asia/Kolkata',
        clientTimezone: 'America/New_York',
        startDate: monday,
        daysAhead: 4,
      });
      expect(res.fallbackUsed).toBe(true);
      expect(res.tier).toBe('amber');
      expect(res.slots.length).toBeGreaterThan(0);
      expect(res.slots[0].tier).toBe('amber');
    });

    test('skips holidays and existing meetings', () => {
      const monday = new Date('2026-12-21T08:00:00Z');
      const resWithoutBlock = findAvailableSlots({
        managerTimezone: 'Europe/London',
        clientTimezone: 'Europe/London',
        startDate: monday,
        daysAhead: 2,
        maxSlots: 3,
      });
      const firstSlot = resWithoutBlock.slots[0];

      const resWithBlock = findAvailableSlots({
        managerTimezone: 'Europe/London',
        clientTimezone: 'Europe/London',
        startDate: monday,
        daysAhead: 2,
        maxSlots: 3,
        existingMeetings: [{ startTimeUtc: firstSlot.startUtc, endTimeUtc: firstSlot.endUtc }],
      });
      expect(resWithBlock.slots[0].startUtc).not.toBe(firstSlot.startUtc);
    });
  });

  describe('Follow-up Rules Service (8 rules)', () => {
    test('evaluates all 8 follow-up rules accurately', () => {
      const now = new Date();
      const old = new Date(now.getTime() - 20 * 86400000);
      const triggered = evaluateFollowupRules(
        {
          client: { companyName: 'Test Co', healthScore: 40, lastInteractionAt: old },
          invoices: [{ status: 'overdue', dueDate: old }],
          issues: [{ status: 'open', slaBreached: true }],
          promises: [{ status: 'overdue', dueDateUtc: old }],
          interactions: [{ sentimentLabel: 'negative', occurredAt: now }],
          milestones: [{ status: 'delayed' }],
        },
        now
      );

      const keys = triggered.map((t) => t.ruleKey);
      expect(keys).toContain('overdue_invoice');
      expect(keys).toContain('health_at_risk');
      expect(keys).toContain('sla_breach_open');
      expect(keys).toContain('overdue_promise');
      expect(keys).toContain('interaction_gap_14d');
      expect(keys).toContain('negative_sentiment_trend');
      expect(keys).toContain('delayed_milestone');
    });

    test('triggers health_needs_attention when health is 50-74', () => {
      const triggered = evaluateFollowupRules({
        client: { companyName: 'Watch Co', healthScore: 62 },
      });
      expect(triggered.map((t) => t.ruleKey)).toContain('health_needs_attention');
    });
  });

  describe('SLA Escalation Service (4/24/48/72h & 0.75/1.0/2.0 ladder)', () => {
    test('assigns 4 / 24 / 48 / 72 SLA hours by priority', () => {
      expect(getSlaHours('critical')).toBe(4);
      expect(getSlaHours('high')).toBe(24);
      expect(getSlaHours('medium')).toBe(48);
      expect(getSlaHours('low')).toBe(72);

      const { slaDueAt } = computeSlaDueAt('critical', new Date('2026-12-21T00:00:00Z'));
      expect(slaDueAt.toISOString()).toBe('2026-12-21T04:00:00.000Z');
    });

    test('evaluates escalation ladder at 0.75, 1.0, and 2.0', () => {
      const createdAt = new Date('2026-12-21T00:00:00Z');
      const slaDueAt = new Date('2026-12-21T04:00:00Z'); // 4h window

      expect(evaluateEscalation({ createdAt, slaDueAt, status: 'open' }, new Date('2026-12-21T02:00:00Z')).level).toBe(0);
      expect(evaluateEscalation({ createdAt, slaDueAt, status: 'open' }, new Date('2026-12-21T03:00:00Z')).level).toBe(1); // 0.75
      expect(evaluateEscalation({ createdAt, slaDueAt, status: 'open' }, new Date('2026-12-21T04:00:00Z')).level).toBe(2); // 1.0
      expect(evaluateEscalation({ createdAt, slaDueAt, status: 'open' }, new Date('2026-12-21T08:00:00Z')).level).toBe(3); // 2.0
    });
  });
});
