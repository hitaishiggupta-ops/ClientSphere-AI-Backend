const { Op } = require('sequelize');
const { Client, Holiday, Meeting } = require('../models');
const { canAccessClient } = require('../middleware/scope');
const { findAvailableSlots } = require('../services/slotFinder.service');
const apiResponse = require('../utils/apiResponse');

async function getSlots(req, res, next) {
  try {
    const { clientId, managerTimezone, daysAhead = 5 } = req.body;
    const client = await Client.findByPk(clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const now = new Date();
    const endWindow = new Date(now.getTime() + (daysAhead + 2) * 86400000);

    const [holidays, existingMeetings] = await Promise.all([
      Holiday.findAll({
        where: {
          countryCode: { [Op.in]: [client.countryCode, 'IN'] },
        },
      }),
      Meeting.findAll({
        where: {
          status: 'scheduled',
          startTimeUtc: { [Op.between]: [now, endWindow] },
          [Op.or]: [{ organizerId: req.user.id }, { clientId: client.id }],
        },
      }),
    ]);

    const result = findAvailableSlots({
      managerTimezone: managerTimezone || req.user.timezone || 'Asia/Kolkata',
      clientTimezone: client.timezone,
      startDate: now,
      daysAhead,
      holidays: holidays.map((h) => h.toJSON()),
      existingMeetings: existingMeetings.map((m) => m.toJSON()),
    });

    return apiResponse.success(res, {
      client: { id: client.id, companyName: client.companyName, timezone: client.timezone },
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getSlots };
