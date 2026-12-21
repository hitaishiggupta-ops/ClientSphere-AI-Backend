const { Contact, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const clientWhere = getClientScopeWhere(req.user, 'id');
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;

    const contacts = await Contact.findAll({
      where,
      include: [{ model: Client, as: 'client', where: clientWhere, attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['isPrimary', 'DESC'], ['id', 'ASC']],
    });
    return apiResponse.success(res, contacts);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    if (req.body.isPrimary) {
      await Contact.update({ isPrimary: false }, { where: { clientId: client.id } });
    }
    const contact = await Contact.create(req.body);
    return apiResponse.created(res, contact, 'Contact created');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const contact = await Contact.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!contact) return apiResponse.error(res, 'Contact not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, contact.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    if (req.body.isPrimary) {
      await Contact.update({ isPrimary: false }, { where: { clientId: contact.clientId } });
    }
    await contact.update(req.body);
    return apiResponse.success(res, contact, 'Contact updated');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const contact = await Contact.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!contact) return apiResponse.error(res, 'Contact not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, contact.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    await contact.destroy();
    return apiResponse.success(res, null, 'Contact deleted');
  } catch (err) {
    return next(err);
  }
}

async function listForClient(req, res, next) {
  req.query = { ...req.query, clientId: req.params.id };
  return list(req, res, next);
}

async function createForClient(req, res, next) {
  req.body = { ...req.body, clientId: Number(req.params.id) };
  return create(req, res, next);
}

module.exports = { list, create, update, remove, listForClient, createForClient };
