function buildClientSummaryPrompt(context) {
  const { client, issues, invoices, interactions, alerts } = context;
  return (
    `Summarize the account health and priority actions for client "${client.companyName}" (${client.country}, ${client.timezone}).\n` +
    `Health Score: ${client.healthScore}/100, Churn Risk: ${client.churnRiskScore}%, MRR: ${client.mrr} ${client.currency}.\n` +
    `Open Alerts: ${alerts.length}, Recent Issues: ${issues.length}, Recent Invoices: ${invoices.length}, Recent Interactions: ${interactions.length}.\n` +
    `Provide 3 concise bullet points.`
  );
}

function buildFollowUpEmailPrompt({ companyName, purpose = 'account check-in', tone = 'professional', senderName = 'Account Manager' }) {
  return (
    `Write a concise ${tone} follow-up email to "${companyName}" regarding "${purpose}". ` +
    `Keep it under 120 words and sign off as "${senderName}".`
  );
}

function buildAssistantQaPrompt(question, portfolioSummary) {
  return (
    `You are ClientSphere AI Assistant. Answer concisely using ONLY these scoped live metrics:\n` +
    JSON.stringify(portfolioSummary) +
    `\n\nUser question: ${question}`
  );
}

module.exports = {
  buildClientSummaryPrompt,
  buildFollowUpEmailPrompt,
  buildAssistantQaPrompt,
};
