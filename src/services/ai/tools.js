const { Op } = require('sequelize');
const { Client, Issue, Invoice, Alert, Interaction } = require('../../models');
const { getClientScopeWhere } = require('../../middleware/scope');

/**
 * Scoped AI read-only tools using Sequelize ORM only (no raw SQL).
 * All queries strictly enforce the caller's role & tenant scope.
 */
async function getScopedPortfolioSummary(user) {
  const clientWhere = getClientScopeWhere(user, 'id');
  const clients = await Client.findAll({
    where: clientWhere,
    attributes: ['id', 'companyName', 'country', 'timezone', 'status', 'mrr', 'healthScore', 'churnRiskScore'],
  });

  const clientIds = clients.map((c) => c.id);
  const [openIssues, overdueInvoices, openAlerts] = await Promise.all([
    Issue.count({ where: { clientId: { [Op.in]: clientIds.length ? clientIds : [-1] }, status: { [Op.in]: ['open', 'in_progress'] } } }),
    Invoice.count({ where: { clientId: { [Op.in]: clientIds.length ? clientIds : [-1] }, status: 'overdue' } }),
    Alert.count({ where: { clientId: { [Op.in]: clientIds.length ? clientIds : [-1] }, status: 'open' } }),
  ]);

  const atRiskClients = clients.filter((c) => Number(c.healthScore) < 50);

  return {
    totalClients: clients.length,
    atRiskCount: atRiskClients.length,
    atRiskNames: atRiskClients.map((c) => c.companyName),
    openIssues,
    overdueInvoices,
    openAlerts,
  };
}

async function getScopedClientContext(user, clientId) {
  const clientWhere = { ...getClientScopeWhere(user, 'id'), id: clientId };
  const client = await Client.findOne({ where: clientWhere });
  if (!client) return null;

  const [issues, invoices, interactions, alerts] = await Promise.all([
    Issue.findAll({ where: { clientId: client.id }, limit: 5, order: [['createdAt', 'DESC']] }),
    Invoice.findAll({ where: { clientId: client.id }, limit: 5, order: [['dueDate', 'DESC']] }),
    Interaction.findAll({ where: { clientId: client.id }, limit: 5, order: [['occurredAt', 'DESC']] }),
    Alert.findAll({ where: { clientId: client.id, status: 'open' } }),
  ]);

  return {
    client: client.toJSON(),
    issues: issues.map((i) => i.toJSON()),
    invoices: invoices.map((i) => i.toJSON()),
    interactions: interactions.map((i) => i.toJSON()),
    alerts: alerts.map((a) => a.toJSON()),
  };
}

module.exports = {
  getScopedPortfolioSummary,
  getScopedClientContext,
};
