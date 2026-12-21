const { ClientPromise, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;
    if (req.query.status) where.status = req.query.status;

    const promises = await ClientPromise.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['dueDateUtc', 'ASC']],
    });
    return apiResponse.success(res, promises);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const promise = await ClientPromise.create({
      ...req.body,
      ownerId: req.body.ownerId || req.user.id,
      dueDateUtc: new Date(req.body.dueDateUtc),
    });
    return apiResponse.created(res, promise, 'Promise created');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const promise = await ClientPromise.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!promise) return apiResponse.error(res, 'Promise not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, promise.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const updates = { ...req.body };
    if (updates.status === 'fulfilled' && !promise.fulfilledAt) updates.fulfilledAt = new Date();
    if (updates.dueDateUtc) updates.dueDateUtc = new Date(updates.dueDateUtc);

    await promise.update(updates);
    return apiResponse.success(res, promise, 'Promise updated');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const promise = await ClientPromise.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!promise) return apiResponse.error(res, 'Promise not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, promise.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    await promise.destroy();
    return apiResponse.success(res, null, 'Promise deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, create, update, remove };
