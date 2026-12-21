const { Op } = require('sequelize');
const { Client, HealthHistory, Issue, Invoice } = require('../models');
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

module.exports = { healthTrends, slaCompliance, revenue };
