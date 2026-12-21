const { Op } = require('sequelize');
const { Client, HealthHistory, Issue, Invoice, Interaction, Meeting, Alert, User } = require('../models');
const { getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

async function healthTrends(req, res, next) {
  try {
    const clients = await Client.findAll({ where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName'] });
    const ids = clients.map((c) => c.id);
    const history = await HealthHistory.findAll({
      where: { clientId: { [Op.in]: ids.length ? ids : [-1] } },
      order: [['recordedAt', 'DESC']],
      limit: 100,
    });
    return apiResponse.success(res, history);
  } catch (err) {
    return next(err);
  }
}

async function slaCompliance(req, res, next) {
  try {
    const clients = await Client.findAll({ where: getClientScopeWhere(req.user, 'id'), attributes: ['id'] });
    const ids = clients.map((c) => c.id);
    const issues = await Issue.findAll({ where: { clientId: { [Op.in]: ids.length ? ids : [-1] } } });

    const total = issues.length;
    const breached = issues.filter((i) => i.slaBreached).length;
    const complianceRatePct = total > 0 ? Number((((total - breached) / total) * 100).toFixed(2)) : 100;

    return apiResponse.success(res, { totalIssues: total, breached, withinSla: total - breached, complianceRatePct });
  } catch (err) {
    return next(err);
  }
}

async function revenue(req, res, next) {
  try {
    const clients = await Client.findAll({ where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'mrr', 'country'] });
    const ids = clients.map((c) => c.id);
    const invoices = await Invoice.findAll({ where: { clientId: { [Op.in]: ids.length ? ids : [-1] } } });

    const totalMrr = Number(clients.reduce((s, c) => s + Number(c.mrr || 0), 0).toFixed(2));
    const totalInvoiced = Number(invoices.reduce((s, i) => s + Number(i.amount || 0), 0).toFixed(2));
    const totalCollected = Number(invoices.reduce((s, i) => s + Number(i.amountPaid || 0), 0).toFixed(2));

    return apiResponse.success(res, { totalMrr, projectedArr: Number((totalMrr * 12).toFixed(2)), totalInvoiced, totalCollected });
  } catch (err) {
    return next(err);
  }
}

async function weekly(req, res, next) {
  try {
    const since = new Date(Date.now() - 7 * 86400000);
    const clients = await Client.findAll({ where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'healthScore'] });
    const ids = clients.length ? clients.map((c) => c.id) : [-1];
    const inScope = { [Op.in]: ids };

    const [interactions, meetingsDone, meetingsMissed, issuesOpened, issuesResolved, invoicesPaid, newAlerts] = await Promise.all([
      Interaction.count({ where: { clientId: inScope, occurredAt: { [Op.gte]: since } } }),
      Meeting.count({ where: { clientId: inScope, status: 'completed', startTimeUtc: { [Op.gte]: since } } }),
      Meeting.count({ where: { clientId: inScope, status: 'no_show', startTimeUtc: { [Op.gte]: since } } }),
      Issue.count({ where: { clientId: inScope, createdAt: { [Op.gte]: since } } }),
      Issue.count({ where: { clientId: inScope, resolvedAt: { [Op.gte]: since } } }),
      Invoice.findAll({ where: { clientId: inScope, paidAt: { [Op.gte]: since } } }),
      Alert.count({ where: { clientId: inScope, createdAt: { [Op.gte]: since } } }),
    ]);

    const healthy = clients.filter((c) => c.healthScore >= 75).length;
    const atRisk = clients.filter((c) => c.healthScore < 50).length;

    return apiResponse.success(res, {
      periodStart: since.toISOString(),
      periodEnd: new Date().toISOString(),
      clients: { total: clients.length, healthy, needsAttention: clients.length - healthy - atRisk, atRisk },
      interactionsLogged: interactions,
      meetings: { completed: meetingsDone, missed: meetingsMissed },
      issues: { opened: issuesOpened, resolved: issuesResolved },
      invoicesPaidCount: invoicesPaid.length,
      amountCollected: Number(invoicesPaid.reduce((s, i) => s + Number(i.amountPaid || 0), 0).toFixed(2)),
      newAlerts,
    });
  } catch (err) {
    return next(err);
  }
}

async function managerPerformance(req, res, next) {
  try {
    // Admin sees every manager; a manager sees only their own row
    const managerWhere = req.user.role === 'admin' ? { role: { [Op.in]: ['manager', 'admin'] } } : { id: req.user.id };
    const managers = await User.findAll({ where: { ...managerWhere, isActive: true }, attributes: ['id', 'name', 'email', 'role'] });

    const rows = [];
    for (const m of managers) {
      const clients = await Client.findAll({ where: { ownerId: m.id }, attributes: ['id', 'healthScore'] });
      if (!clients.length && m.role === 'admin') continue;
      const ids = clients.length ? clients.map((c) => c.id) : [-1];
      const [openAlerts, openIssues, breached, overdueInvoices] = await Promise.all([
        Alert.count({ where: { clientId: { [Op.in]: ids }, status: 'open' } }),
        Issue.count({ where: { clientId: { [Op.in]: ids }, status: { [Op.in]: ['open', 'in_progress', 'waiting_client'] } } }),
        Issue.count({ where: { clientId: { [Op.in]: ids }, slaBreached: true } }),
        Invoice.count({ where: { clientId: { [Op.in]: ids }, status: 'overdue' } }),
      ]);
      const avg = clients.length ? Number((clients.reduce((s, c) => s + c.healthScore, 0) / clients.length).toFixed(1)) : null;
      rows.push({
        managerId: m.id,
        name: m.name,
        clients: clients.length,
        averageHealthScore: avg,
        atRiskClients: clients.filter((c) => c.healthScore < 50).length,
        openAlerts,
        openIssues,
        slaBreaches: breached,
        overdueInvoices,
      });
    }

    return apiResponse.success(res, rows);
  } catch (err) {
    return next(err);
  }
}

module.exports = { healthTrends, slaCompliance, revenue, weekly, managerPerformance };
