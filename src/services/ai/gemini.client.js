const env = require('../../config/env');
const logger = require('../../utils/logger');

function isGeminiAvailable() {
  return Boolean(env.gemini.apiKey && env.gemini.apiKey.trim() !== '');
}

async function generateCompletion(prompt, offlineFallbackFn) {
  if (!isGeminiAvailable()) {
    const fallbackText = typeof offlineFallbackFn === 'function' ? offlineFallbackFn() : 'Offline AI fallback response.';
    return {
      provider: 'offline_fallback',
      model: 'clientsphere-rules-v1',
      text: fallbackText,
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.gemini.model
  )}:generateContent?key=${encodeURIComponent(env.gemini.apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: String(prompt) }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 700 },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n').trim();
    if (!text) throw new Error('Empty Gemini response');

    return {
      provider: 'gemini',
      model: env.gemini.model,
      text,
    };
  } catch (err) {
    logger.warn('Gemini call failed, using offline fallback', { error: err.message });
    return {
      provider: 'offline_fallback',
      model: 'clientsphere-rules-v1',
      text: typeof offlineFallbackFn === 'function' ? offlineFallbackFn() : 'Offline AI fallback response.',
    };
  }
}

module.exports = {
  isGeminiAvailable,
  generateCompletion,
};
