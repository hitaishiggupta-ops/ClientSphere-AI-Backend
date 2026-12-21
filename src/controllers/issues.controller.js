const crypto = require('crypto');
const { Issue, IssueComment, Client, User } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const { computeSlaDueAt, evaluateEscalation } = require('../services/escalation.service');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;
    if (req.query.status) where.status = req.query.status;
    if (req.query.priority) where.priority = req.query.priority;

    const issues = await Issue.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['slaDueAt', 'ASC']],
    });

    const enriched = issues.map((i) => ({
      ...i.toJSON(),
      escalation: evaluateEscalation(i.toJSON()),
    }));

    return apiResponse.success(res, enriched);
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const issue = await Issue.findByPk(req.params.id, {
      include: [
        { model: Client, as: 'client' },
        {
          model: IssueComment,
          as: 'comments',
          include: [{ model: User, as: 'author', attributes: ['id', 'name', 'role'] }],
        },
      ],
    });
    if (!issue) return apiResponse.error(res, 'Issue not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, issue.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    return apiResponse.success(res, {
      ...issue.toJSON(),
      escalation: evaluateEscalation(issue.toJSON()),
    });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const priority = req.body.priority || 'medium';
    const { slaDueAt } = computeSlaDueAt(priority, new Date());
    const issueNumber = `ISS-${new Date().getFullYear()}-${crypto.randomInt(100, 999)}${crypto.randomBytes(1).toString('hex').toUpperCase()}`;

    const issue = await Issue.create({
      issueNumber,
      clientId: client.id,
      assigneeId: req.body.assigneeId ?? client.ownerId ?? req.user.id,
      title: req.body.title,
      description: req.body.description,
      priority,
      status: 'open',
      slaDueAt,
    });

    return apiResponse.created(res, {
      ...issue.toJSON(),
      escalation: evaluateEscalation(issue.toJSON()),
    }, 'Issue created');
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const issue = await Issue.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!issue) return apiResponse.error(res, 'Issue not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, issue.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const updates = { ...req.body };
    if (updates.priority && updates.priority !== issue.priority) {
      const { slaDueAt } = computeSlaDueAt(updates.priority, issue.createdAt);
      updates.slaDueAt = slaDueAt;
    }
    if ((updates.status === 'resolved' || updates.status === 'closed') && !issue.resolvedAt) {
      updates.resolvedAt = new Date();
    }

    await issue.update(updates);
    return apiResponse.success(res, {
      ...issue.toJSON(),
      escalation: evaluateEscalation(issue.toJSON()),
    }, 'Issue updated');
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const issue = await Issue.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!issue) return apiResponse.error(res, 'Issue not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, issue.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const comment = await IssueComment.create({
      issueId: issue.id,
      authorId: req.user.id,
      body: req.body.body,
      isInternal: req.user.role === 'client' ? false : Boolean(req.body.isInternal),
    });

    return apiResponse.created(res, comment, 'Comment added');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, getOne, create, update, addComment };
