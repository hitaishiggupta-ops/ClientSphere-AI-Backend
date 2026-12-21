const { Client, Project, Milestone, Invoice, Document, Issue, IssueComment } = require('../models');
const apiResponse = require('../utils/apiResponse');

async function overview(req, res, next) {
  try {
    if (!req.user.clientId) return apiResponse.error(res, 'No client organization linked', 403, 'FORBIDDEN');
    const client = await Client.findByPk(req.user.clientId, {
      attributes: ['id', 'companyName', 'country', 'timezone', 'tier', 'status', 'healthScore'],
    });
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');

    const [projects, openInvoices, publicDocs, openIssues] = await Promise.all([
      Project.count({ where: { clientId: client.id } }),
      Invoice.count({ where: { clientId: client.id, status: ['sent', 'partial', 'overdue'] } }),
      Document.count({ where: { clientId: client.id, isPublic: true } }),
      Issue.count({ where: { clientId: client.id, status: ['open', 'in_progress', 'waiting_client'] } }),
    ]);

    return apiResponse.success(res, { client, counts: { projects, openInvoices, publicDocs, openIssues } });
  } catch (err) {
    return next(err);
  }
}

async function projects(req, res, next) {
  try {
    const rows = await Project.findAll({
      where: { clientId: req.user.clientId || -1 },
      include: [{ model: Milestone, as: 'milestones' }],
    });
    return apiResponse.success(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function invoices(req, res, next) {
  try {
    const rows = await Invoice.findAll({
      where: { clientId: req.user.clientId || -1 },
      order: [['dueDate', 'DESC']],
    });
    return apiResponse.success(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function documents(req, res, next) {
  try {
    // Strictly hide non-public documents from client portal
    const rows = await Document.findAll({
      where: { clientId: req.user.clientId || -1, isPublic: true },
      order: [['createdAt', 'DESC']],
    });
    return apiResponse.success(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function issues(req, res, next) {
  try {
    const rows = await Issue.findAll({
      where: { clientId: req.user.clientId || -1 },
      include: [
        {
          model: IssueComment,
          as: 'comments',
          where: { isInternal: false },
          required: false,
        },
      ],
      order: [['createdAt', 'DESC']],
    });
    return apiResponse.success(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function issueComments(req, res, next) {
  try {
    const issue = await Issue.findOne({
      where: { id: req.params.id, clientId: req.user.clientId || -1 },
    });
    if (!issue) return apiResponse.error(res, 'Issue not found', 404, 'NOT_FOUND');

    // Strictly hide is_internal comments from client portal
    const comments = await IssueComment.findAll({
      where: { issueId: issue.id, isInternal: false },
      order: [['createdAt', 'ASC']],
    });
    return apiResponse.success(res, comments);
  } catch (err) {
    return next(err);
  }
}

module.exports = { overview, projects, invoices, documents, issues, issueComments };
