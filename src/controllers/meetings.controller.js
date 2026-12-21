const { Op } = require('sequelize');
const { Meeting, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const { toClientTimezone } = require('../utils/timezone');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;
    if (req.query.status) where.status = req.query.status;

    const meetings = await Meeting.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'timezone', 'ownerId'] }],
      order: [['startTimeUtc', 'ASC']],
    });

    const enriched = meetings.map((m) => ({
      ...m.toJSON(),
      clientLocalStart: toClientTimezone(m.startTimeUtc, m.client?.timezone || m.timezone),
    }));

    return apiResponse.success(res, enriched);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const startTimeUtc = new Date(req.body.startTimeUtc);
    const endTimeUtc = new Date(req.body.endTimeUtc);
    if (endTimeUtc <= startTimeUtc) {
      return apiResponse.error(res, 'endTimeUtc must be after startTimeUtc', 400, 'BAD_REQUEST');
    }

    const conflict = await Meeting.findOne({
      where: {
        organizerId: req.user.id,
        status: 'scheduled',
        startTimeUtc: { [Op.lt]: endTimeUtc },
        endTimeUtc: { [Op.gt]: startTimeUtc },
      },
    });
    if (conflict) {
      return apiResponse.error(res, `Overlapping meeting conflict: ${conflict.title}`, 409, 'CONFLICT');
    }

    const meeting = await Meeting.create({
      ...req.body,
      organizerId: req.user.id,
      timezone: req.body.timezone || client.timezone,
      startTimeUtc,
      endTimeUtc,
    });
    return apiResponse.created(res, meeting, 'Meeting scheduled');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const meeting = await Meeting.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!meeting) return apiResponse.error(res, 'Meeting not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, meeting.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const updates = { ...req.body };
    if (updates.startTimeUtc) updates.startTimeUtc = new Date(updates.startTimeUtc);
    if (updates.endTimeUtc) updates.endTimeUtc = new Date(updates.endTimeUtc);
    await meeting.update(updates);
    return apiResponse.success(res, meeting, 'Meeting updated');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const meeting = await Meeting.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!meeting) return apiResponse.error(res, 'Meeting not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, meeting.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    await meeting.destroy();
    return apiResponse.success(res, null, 'Meeting deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, create, update, remove };
