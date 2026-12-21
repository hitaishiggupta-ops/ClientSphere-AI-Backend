const { isGeminiAvailable, generateCompletion } = require('../services/ai/gemini.client');
const { getScopedPortfolioSummary, getScopedClientContext } = require('../services/ai/tools');
const {
  buildClientSummaryPrompt,
  buildFollowUpEmailPrompt,
  buildAssistantQaPrompt,
} = require('../services/ai/prompts');
const apiResponse = require('../utils/apiResponse');

async function status(_req, res) {
  return apiResponse.success(res, {
    geminiConfigured: isGeminiAvailable(),
    activeProvider: isGeminiAvailable() ? 'gemini' : 'offline_fallback',
  });
}

async function summarizeClient(req, res, next) {
  try {
    const context = await getScopedClientContext(req.user, req.params.id);
    if (!context) return apiResponse.error(res, 'Client not found or out of scope', 404, 'NOT_FOUND');

    const prompt = buildClientSummaryPrompt(context);
    const result = await generateCompletion(prompt, () => {
      const { client, issues, invoices, alerts } = context;
      return `${client.companyName} (${client.country}, ${client.timezone}): Health ${client.healthScore}/100, Churn Risk ${client.churnRiskScore}%, MRR ${client.mrr} ${client.currency}. Open alerts: ${alerts.length}, issues: ${issues.length}, invoices: ${invoices.length}.`;
    });

    return apiResponse.success(res, { clientId: context.client.id, ...result });
  } catch (err) {
    return next(err);
  }
}

async function draftEmail(req, res, next) {
  try {
    const context = await getScopedClientContext(req.user, req.body.clientId);
    if (!context) return apiResponse.error(res, 'Client not found or out of scope', 404, 'NOT_FOUND');

    const purpose = req.body.purpose || 'account check-in';
    const tone = req.body.tone || 'professional';
    const prompt = buildFollowUpEmailPrompt({
      companyName: context.client.companyName,
      purpose,
      tone,
      senderName: req.user.name,
    });

    const result = await generateCompletion(
      prompt,
      () =>
        `Subject: ${purpose} — ${context.client.companyName}\n\nHi ${context.client.companyName} team,\n\nI wanted to follow up regarding ${purpose}. Let us know a convenient time to connect.\n\nBest regards,\n${req.user.name}`
    );

    return apiResponse.success(res, { clientId: context.client.id, ...result });
  } catch (err) {
    return next(err);
  }
}

async function ask(req, res, next) {
  try {
    const portfolio = await getScopedPortfolioSummary(req.user);
    const prompt = buildAssistantQaPrompt(req.body.question, portfolio);

    const result = await generateCompletion(
      prompt,
      () =>
        `Scoped Portfolio Summary: ${portfolio.totalClients} client(s), ${portfolio.atRiskCount} at risk${portfolio.atRiskNames.length ? ` (${portfolio.atRiskNames.join(', ')})` : ''}, ${portfolio.openIssues} open issue(s), ${portfolio.overdueInvoices} overdue invoice(s), ${portfolio.openAlerts} open alert(s).`
    );

    return apiResponse.success(res, { ...result, portfolio });
  } catch (err) {
    return next(err);
  }
}

module.exports = { status, summarizeClient, draftEmail, ask };
