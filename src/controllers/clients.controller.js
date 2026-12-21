const { Op } = require('sequelize');
const { Client, Contact, Project, Invoice, Issue, Alert, User } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const { recalculateClientHealth } = require('../services/healthScore.service');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = { ...getClientScopeWhere(req.user, 'id') };
    if (req.query.countryCode) where.countryCode = req.query.countryCode;
    if (req.query.status) where.status = req.query.status;
    if (req.query.search) {
      where.companyName = { [Op.like]: `%${req.query.search.trim()}%` };
    }

    const { rows, count } = await Client.findAndCountAll({
      where,
      include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }],
      limit,
      offset,
      order: [['id', 'ASC']],
    });

    return apiResponse.paginated(res, rows, count, { page, limit });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const client = await Client.findByPk(req.params.id, {
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email'] },
        { model: Contact, as: 'contacts' },
      ],
    });
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');
    return apiResponse.success(res, client);
  } catch (err) {
    return next(err);
  }
}

async function summary(req, res, next) {
  try {
    const client = await Client.findByPk(req.params.id, {
      include: [
        { model: Contact, as: 'contacts' },
        { model: Project, as: 'projects' },
        { model: Invoice, as: 'invoices' },
        { model: Issue, as: 'issues' },
        { model: Alert, as: 'alerts', where: { status: 'open' }, required: false },
      ],
    });
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');
    return apiResponse.success(res, client);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.create({
      ...req.body,
      ownerId: req.body.ownerId ?? req.user.id,
      onboardingDate: req.body.onboardingDate || new Date(),
    });
    res.locals.audit = { action: 'CREATE', entityId: client.id, oldValues: null, newValues: client.toJSON() };
    return apiResponse.created(res, client, 'Client created');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const client = await Client.findByPk(req.params.id);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = client.toJSON();
    await client.update(req.body);
    res.locals.audit = { action: 'UPDATE', entityId: client.id, oldValues, newValues: client.toJSON() };
    return apiResponse.success(res, client, 'Client updated');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const client = await Client.findByPk(req.params.id);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = client.toJSON();
    await client.destroy();
    res.locals.audit = { action: 'DELETE', entityId: oldValues.id, oldValues, newValues: null };
    return apiResponse.success(res, null, 'Client deleted');
  } catch (err) {
    return next(err);
  }
}

async function recalculateHealth(req, res, next) {
  try {
    const client = await Client.findByPk(req.params.id);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const result = await recalculateClientHealth(client.id);
    return apiResponse.success(res, result, 'Client health recalculated');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  getOne,
  summary,
  create,
  update,
  remove,
  recalculateHealth,
};
