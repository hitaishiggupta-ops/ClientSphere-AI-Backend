const { Op } = require('sequelize');
const { Client, Issue, ClientPromise, Invoice, Alert } = require('../models');
const { getClientScopeWhere } = require('../middleware/scope');
const { rankClientsByAttention } = require('../services/attention.service');
const apiResponse = require('../utils/apiResponse');

async function getDashboard(req, res, next) {
  try {
    const clientWhere = getClientScopeWhere(req.user, 'id');
    const clients = await Client.findAll({ where: clientWhere });
    const clientIds = clients.map((c) => c.id);
    const idFilter = clientIds.length ? { [Op.in]: clientIds } : { [Op.in]: [-1] };

    const [issues, promises, overdueInvoices, openAlerts] = await Promise.all([
      Issue.findAll({ where: { clientId: idFilter, status: { [Op.notIn]: ['resolved', 'closed'] } } }),
      ClientPromise.findAll({ where: { clientId: idFilter, status: { [Op.in]: ['open', 'overdue'] } } }),
      Invoice.count({ where: { clientId: idFilter, status: 'overdue' } }),
      Alert.count({ where: { clientId: idFilter, status: 'open' } }),
    ]);

    const bundles = clients.map((c) => ({
      client: c.toJSON(),
      openIssues: issues.filter((i) => i.clientId === c.id).map((i) => i.toJSON()),
      openPromises: promises.filter((p) => p.clientId === c.id).map((p) => p.toJSON()),
    }));

    const attentionQueue = rankClientsByAttention(bundles).slice(0, 10);

    const bands = { Healthy: 0, 'Needs attention': 0, 'At risk': 0 };
    clients.forEach((c) => {
      if (c.healthScore >= 75) bands.Healthy += 1;
      else if (c.healthScore >= 50) bands['Needs attention'] += 1;
      else bands['At risk'] += 1;
    });

    const totalMrr = Number(clients.reduce((s, c) => s + Number(c.mrr || 0), 0).toFixed(2));

    return apiResponse.success(res, {
      kpis: {
        totalClients: clients.length,
        totalMrr,
        openIssues: issues.length,
        overdueInvoices,
        openAlerts,
      },
      healthBands: bands,
      attentionQueue,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getDashboard };
