const { AuditLog } = require('../models');
const logger = require('../utils/logger');

const AUDITED_ENTITIES = new Set(['clients', 'projects', 'invoices', 'settings']);

async function recordAudit({
  userId = null,
  action,
  entityType,
  entityId = null,
  oldValues = null,
  newValues = null,
  ipAddress = null,
}) {
  try {
    return await AuditLog.create({
      userId,
      action,
      entityType,
      entityId,
      details: {
        old: oldValues,
        new: newValues,
      },
      ipAddress,
    });
  } catch (err) {
    logger.warn('Failed to write audit log', { action, entityType, error: err.message });
    return null;
  }
}

/**
 * Express middleware that captures old/new JSON snapshots on audited entities
 * (clients, projects, invoices, settings) when controllers set `res.locals.audit = { entityId, oldValues, newValues }`.
 */
function auditMiddleware(entityType, defaultAction = 'UPDATE') {
  return (req, res, next) => {
    if (!AUDITED_ENTITIES.has(entityType)) return next();

    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300 && res.locals.audit) {
        const { entityId = null, oldValues = null, newValues = null, action = defaultAction } = res.locals.audit;
        recordAudit({
          userId: req.user?.id || null,
          action,
          entityType,
          entityId,
          oldValues,
          newValues,
          ipAddress: req.ip || null,
        });
      }
    });

    return next();
  };
}

module.exports = {
  AUDITED_ENTITIES,
  recordAudit,
  auditMiddleware,
};
