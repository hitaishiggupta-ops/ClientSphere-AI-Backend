const { Alert, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const { syncClientAlerts } = require('../services/followupRules.service');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.clientId) where.clientId = req.query.clientId;

    const alerts = await Alert.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['createdAt', 'DESC']],
    });
    return apiResponse.success(res, alerts);
  } catch (err) {
    return next(err);
  }
}

async function dismiss(req, res, next) {
  try {
    const alert = await Alert.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!alert) return apiResponse.error(res, 'Alert not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, alert.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    await alert.update({ status: 'dismissed', dismissedAt: new Date() });
    return apiResponse.success(res, alert, 'Alert dismissed for 7 days');
  } catch (err) {
    return next(err);
  }
}

async function resolve(req, res, next) {
  try {
    const alert = await Alert.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!alert) return apiResponse.error(res, 'Alert not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, alert.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    await alert.update({ status: 'resolved', isResolved: true, resolvedAt: new Date() });
    return apiResponse.success(res, alert, 'Alert resolved');
  } catch (err) {
    return next(err);
  }
}

async function scanClient(req, res, next) {
  try {
    const client = await Client.findByPk(req.params.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const result = await syncClientAlerts(client.id);
    return apiResponse.success(res, result, 'Follow-up rules evaluated');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, dismiss, resolve, scanClient };
