const { Project, Milestone, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;
    if (req.query.status) where.status = req.query.status;

    const projects = await Project.findAll({
      where,
      include: [
        { model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] },
        { model: Milestone, as: 'milestones' },
      ],
      order: [['id', 'ASC']],
    });
    return apiResponse.success(res, projects);
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const project = await Project.findByPk(req.params.id, {
      include: [
        { model: Client, as: 'client' },
        { model: Milestone, as: 'milestones' },
      ],
    });
    if (!project) return apiResponse.error(res, 'Project not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, project.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');
    return apiResponse.success(res, project);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const project = await Project.create({ ...req.body, managerId: req.body.managerId ?? req.user.id });
    res.locals.audit = { action: 'CREATE', entityId: project.id, oldValues: null, newValues: project.toJSON() };
    return apiResponse.created(res, project, 'Project created');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const project = await Project.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!project) return apiResponse.error(res, 'Project not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, project.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = project.toJSON();
    await project.update(req.body);
    res.locals.audit = { action: 'UPDATE', entityId: project.id, oldValues, newValues: project.toJSON() };
    return apiResponse.success(res, project, 'Project updated');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const project = await Project.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!project) return apiResponse.error(res, 'Project not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, project.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const oldValues = project.toJSON();
    await project.destroy();
    res.locals.audit = { action: 'DELETE', entityId: oldValues.id, oldValues, newValues: null };
    return apiResponse.success(res, null, 'Project deleted');
  } catch (err) {
    return next(err);
  }
}

async function addMilestone(req, res, next) {
  try {
    const project = await Project.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!project) return apiResponse.error(res, 'Project not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, project.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const milestone = await Milestone.create({ ...req.body, projectId: project.id });
    return apiResponse.created(res, milestone, 'Milestone created');
  } catch (err) {
    return next(err);
  }
}

async function updateMilestone(req, res, next) {
  try {
    const milestone = await Milestone.findByPk(req.params.milestoneId, {
      include: [{ model: Project, as: 'project', include: [{ model: Client, as: 'client' }] }],
    });
    if (!milestone) return apiResponse.error(res, 'Milestone not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, milestone.project.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const updates = { ...req.body };
    if (updates.status === 'completed' && !milestone.completedAt) updates.completedAt = new Date();
    await milestone.update(updates);
    return apiResponse.success(res, milestone, 'Milestone updated');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, getOne, create, update, remove, addMilestone, updateMilestone };
