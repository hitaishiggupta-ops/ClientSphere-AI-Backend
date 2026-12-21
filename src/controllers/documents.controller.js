const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { Document, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;
    if (req.query.category) where.category = req.query.category;

    const docs = await Document.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['createdAt', 'DESC']],
    });
    return apiResponse.success(res, docs);
  } catch (err) {
    return next(err);
  }
}

async function uploadFile(req, res, next) {
  try {
    if (!req.file) {
      return apiResponse.error(res, 'File is required (field: file)', 400, 'BAD_REQUEST');
    }

    const clientId = Number(req.body.clientId);
    const client = await Client.findByPk(clientId);
    if (!client || !canAccessClient(req.user, client)) {
      fs.unlink(req.file.path, () => {});
      return apiResponse.error(res, client ? 'Forbidden' : 'Client not found', client ? 403 : 404);
    }

    const doc = await Document.create({
      clientId,
      uploadedById: req.user.id,
      title: req.body.title || req.file.originalname,
      originalFilename: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      category: req.body.category || 'other',
      isPublic: req.body.isPublic === 'true' || req.body.isPublic === true,
    });

    return apiResponse.created(res, doc, 'Document uploaded');
  } catch (err) {
    return next(err);
  }
}

async function download(req, res, next) {
  try {
    const doc = await Document.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!doc) return apiResponse.error(res, 'Document not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, doc.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const safeName = path.basename(doc.storedFilename);
    const fullPath = path.resolve(env.uploads.dir, safeName);
    if (!fullPath.startsWith(path.resolve(env.uploads.dir)) || !fs.existsSync(fullPath)) {
      return apiResponse.error(res, 'Stored file not found', 404, 'NOT_FOUND');
    }

    return res.download(fullPath, doc.originalFilename);
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const doc = await Document.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!doc) return apiResponse.error(res, 'Document not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, doc.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const fullPath = path.resolve(env.uploads.dir, path.basename(doc.storedFilename));
    if (fullPath.startsWith(path.resolve(env.uploads.dir)) && fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    await doc.destroy();
    return apiResponse.success(res, null, 'Document deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, uploadFile, download, remove };
