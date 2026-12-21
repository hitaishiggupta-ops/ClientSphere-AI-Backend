const bcrypt = require('bcryptjs');
const { User, Client, Holiday, AuditLog } = require('../models');
const { getAllSettings, setSetting } = require('../services/settings.service');
const { listJobs, runJob, JOB_NAMES } = require('../jobs');
const apiResponse = require('../utils/apiResponse');

async function listUsers(_req, res, next) {
  try {
    const users = await User.findAll({ order: [['id', 'ASC']] });
    return apiResponse.success(res, users);
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const normalized = req.body.email.trim().toLowerCase();
    const existing = await User.findOne({ where: { email: normalized } });
    if (existing) return apiResponse.error(res, 'Email already exists', 409, 'CONFLICT');

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const user = await User.create({
      ...req.body,
      email: normalized,
      passwordHash,
    });
    return apiResponse.created(res, user.toJSON(), 'User created');
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return apiResponse.error(res, 'User not found', 404, 'NOT_FOUND');
    await user.update(req.body);
    return apiResponse.success(res, user.toJSON(), 'User updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteUser(req, res, next) {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return apiResponse.error(res, 'User not found', 404, 'NOT_FOUND');
    if (Number(user.id) === Number(req.user.id)) {
      return apiResponse.error(res, 'You cannot delete your own account', 400, 'VALIDATION_ERROR');
    }

    // Deactivate instead of erasing the row: interactions and meetings belong to this user and must stay
    const ownedClients = await Client.count({ where: { ownerId: user.id } });
    await user.update({
      isActive: false,
      tokenVersion: Number(user.tokenVersion || 0) + 1,
      refreshTokenHash: null,
    });

    return apiResponse.success(
      res,
      { id: user.id, isActive: false, ownedClients },
      ownedClients > 0
        ? `User deactivated. They still own ${ownedClients} client(s); reassign them.`
        : 'User deactivated'
    );
  } catch (err) {
    return next(err);
  }
}

async function getSettings(_req, res, next) {
  try {
    const data = await getAllSettings();
    return apiResponse.success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function updateSetting(req, res, next) {
  try {
    const { key } = req.params;
    const { value, description } = req.body;
    const result = await setSetting(key, value, description);

    res.locals.audit = {
      action: 'UPDATE',
      entityId: result.setting.id,
      oldValues: { key, value: result.oldValue },
      newValues: { key, value: result.newValue },
    };

    return apiResponse.success(res, result.setting, 'Setting updated');
  } catch (err) {
    return next(err);
  }
}

async function listHolidays(_req, res, next) {
  try {
    const holidays = await Holiday.findAll({ order: [['holidayDate', 'ASC']] });
    return apiResponse.success(res, holidays);
  } catch (err) {
    return next(err);
  }
}

async function createHoliday(req, res, next) {
  try {
    const holiday = await Holiday.create(req.body);
    return apiResponse.created(res, holiday, 'Holiday added');
  } catch (err) {
    return next(err);
  }
}

async function deleteHoliday(req, res, next) {
  try {
    const holiday = await Holiday.findByPk(req.params.id);
    if (!holiday) return apiResponse.error(res, 'Holiday not found', 404, 'NOT_FOUND');
    await holiday.destroy();
    return apiResponse.success(res, null, 'Holiday deleted');
  } catch (err) {
    return next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const logs = await AuditLog.findAll({
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'role'] }],
      order: [['createdAt', 'DESC']],
      limit,
    });
    return apiResponse.success(res, logs);
  } catch (err) {
    return next(err);
  }
}

async function getJobs(_req, res) {
  return apiResponse.success(res, listJobs());
}

async function runJobEndpoint(req, res, next) {
  try {
    const { name } = req.params;
    if (!JOB_NAMES.includes(name)) {
      return apiResponse.error(res, `Unknown job '${name}'. Available: ${JOB_NAMES.join(', ')}`, 404, 'NOT_FOUND');
    }
    const result = await runJob(name);
    return apiResponse.success(res, result, `Job '${name}' executed`);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  getSettings,
  updateSetting,
  listHolidays,
  createHoliday,
  deleteHoliday,
  listAuditLogs,
  getJobs,
  runJobEndpoint,
};
