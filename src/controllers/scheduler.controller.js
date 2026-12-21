const { Op } = require('sequelize');
const { Client, Holiday, Meeting } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const { toClientTimezone, isWithinBusinessHours } = require('../utils/timezone');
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

async function worldClock(req, res, next) {
  try {
    const clients = await Client.findAll({
      where: getClientScopeWhere(req.user, 'id'),
      attributes: ['id', 'companyName', 'country', 'timezone', 'healthScore'],
      order: [['companyName', 'ASC']],
    });

    const now = new Date();
    const items = clients.map((c) => {
      const t = toClientTimezone(now, c.timezone);
      return {
        clientId: c.id,
        companyName: c.companyName,
        country: c.country,
        timezone: t.timezone,
        localTime: t.time,
        localDate: t.date,
        localIso: t.iso,
        utcOffsetMinutes: t.offsetMinutes,
        inWorkingHours: isWithinBusinessHours(now, c.timezone),
        healthScore: c.healthScore,
      };
    });

    return apiResponse.success(res, {
      nowUtc: now.toISOString(),
      reachableNow: items.filter((i) => i.inWorkingHours).length,
      outsideHours: items.filter((i) => !i.inWorkingHours).length,
      clients: items,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getSlots, worldClock };
