const crypto = require('crypto');
const { Invoice, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;
    if (req.query.status) where.status = req.query.status;

    const invoices = await Invoice.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['dueDate', 'DESC']],
    });
    return apiResponse.success(res, invoices);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const invoiceNumber = `INV-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const invoice = await Invoice.create({
      ...req.body,
      invoiceNumber,
      currency: req.body.currency || client.currency || 'USD',
      dueDate: new Date(req.body.dueDate),
    });

    res.locals.audit = { action: 'CREATE', entityId: invoice.id, oldValues: null, newValues: invoice.toJSON() };
    return apiResponse.created(res, invoice, 'Invoice created');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const invoice = await Invoice.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!invoice) return apiResponse.error(res, 'Invoice not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, invoice.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = invoice.toJSON();
    const updates = { ...req.body };
    if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);
    await invoice.update(updates);
    res.locals.audit = { action: 'UPDATE', entityId: invoice.id, oldValues, newValues: invoice.toJSON() };
    return apiResponse.success(res, invoice, 'Invoice updated');
  } catch (err) {
    return next(err);
  }
}

async function pay(req, res, next) {
  try {
    const invoice = await Invoice.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!invoice) return apiResponse.error(res, 'Invoice not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, invoice.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = invoice.toJSON();
    const payAmt = req.body.amount !== undefined ? Number(req.body.amount) : Number(invoice.amount) - Number(invoice.amountPaid);
    const outstanding = Number((Number(invoice.amount) - Number(invoice.amountPaid)).toFixed(2));
    if (payAmt > outstanding + 0.005) {
      return apiResponse.error(res, `Payment exceeds outstanding balance (${outstanding})`, 400, 'VALIDATION_ERROR');
    }
    const newPaid = Math.min(Number(invoice.amount), Number((Number(invoice.amountPaid) + payAmt).toFixed(2)));
    const isFull = newPaid >= Number(invoice.amount);

    await invoice.update({
      amountPaid: newPaid,
      status: isFull ? 'paid' : 'partial',
      paidAt: isFull ? new Date() : invoice.paidAt,
    });

    res.locals.audit = { action: 'PAY', entityId: invoice.id, oldValues, newValues: invoice.toJSON() };
    return apiResponse.success(res, invoice, isFull ? 'Invoice paid in full' : 'Partial payment recorded');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const invoice = await Invoice.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!invoice) return apiResponse.error(res, 'Invoice not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, invoice.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = invoice.toJSON();
    await invoice.destroy();
    res.locals.audit = { action: 'DELETE', entityId: oldValues.id, oldValues, newValues: null };
    return apiResponse.success(res, null, 'Invoice deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, create, update, pay, remove };
