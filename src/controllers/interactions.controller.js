const { Interaction, Client } = require('../models');
const { canAccessClient, getClientScopeWhere } = require('../middleware/scope');
const apiResponse = require('../utils/apiResponse');

const POSITIVE_TERMS = ['great', 'happy', 'thrilled', 'excellent', 'positive', 'good', 'smooth', 'love', 'resolved'];
const NEGATIVE_TERMS = ['concern', 'delay', 'delayed', 'frustrated', 'angry', 'bad', 'issue', 'cancel', 'fail', 'breach'];

function scoreSentiment(text = '') {
  const words = String(text).toLowerCase().split(/\W+/).filter(Boolean);
  let score = 0;
  words.forEach((w) => {
    if (POSITIVE_TERMS.includes(w)) score += 0.35;
    if (NEGATIVE_TERMS.includes(w)) score -= 0.35;
  });
  const clamped = Math.max(-1, Math.min(1, Number(score.toFixed(2))));
  const label = clamped >= 0.2 ? 'positive' : clamped <= -0.2 ? 'negative' : 'neutral';
  return { score: clamped, label };
}

async function list(req, res, next) {
  try {
    const where = {};
    if (req.query.clientId) where.clientId = req.query.clientId;

    const interactions = await Interaction.findAll({
      where,
      include: [{ model: Client, as: 'client', where: getClientScopeWhere(req.user, 'id'), attributes: ['id', 'companyName', 'ownerId'] }],
      order: [['occurredAt', 'DESC']],
    });
    return apiResponse.success(res, interactions);
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const client = await Client.findByPk(req.body.clientId);
    if (!client) return apiResponse.error(res, 'Client not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    const sentiment = scoreSentiment(`${req.body.subject} ${req.body.summary}`);
    const occurredAt = req.body.occurredAt ? new Date(req.body.occurredAt) : new Date();

    const interaction = await Interaction.create({
      ...req.body,
      userId: req.user.id,
      sentimentScore: sentiment.score,
      sentimentLabel: sentiment.label,
      occurredAt,
    });

    if (!client.lastInteractionAt || occurredAt > new Date(client.lastInteractionAt)) {
      await client.update({ lastInteractionAt: occurredAt });
    }

    return apiResponse.created(res, interaction, 'Interaction logged');
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const interaction = await Interaction.findByPk(req.params.id, { include: [{ model: Client, as: 'client' }] });
    if (!interaction) return apiResponse.error(res, 'Interaction not found', 404, 'NOT_FOUND');
    if (!canAccessClient(req.user, interaction.client)) return apiResponse.error(res, 'Forbidden', 403, 'FORBIDDEN');

    await interaction.destroy();
    return apiResponse.success(res, null, 'Interaction deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = { list, create, remove, scoreSentiment };
