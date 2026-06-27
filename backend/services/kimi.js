/**
 * Kimi (Moonshot AI) translation service — RESERVED / NOT YET IMPLEMENTED.
 *
 * When KIMI_API_KEY is configured:
 *   POST https://api.moonshot.cn/v1/chat/completions
 *   Model: moonshot-v1-8k
 *
 * Until then, this always returns { status: "unavailable" }.
 */
async function translateKimi(_text, _targetLang, _scene) {
  const apiKey = process.env.KIMI_API_KEY;
  if (!apiKey) {
    return { status: 'unavailable', reason: 'Kimi API is not yet connected' };
  }

  // ---- Future implementation when API key is available ----
  const { buildSystemPrompt } = require('./systemPrompt');

  const systemPrompt = buildSystemPrompt(_targetLang, _scene);
  const userMessage = `${_text}\n\n请把以上内容翻译成${_targetLang}`;

  const response = await fetch('https://api.moonshot.cn/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'moonshot-v1-8k',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.9,
      max_tokens: 1024,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Kimi API error ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const result = data.choices?.[0]?.message?.content?.trim();

  if (!result) {
    throw new Error('Kimi returned empty response');
  }

  return { status: 'ok', result };
}

module.exports = { translateKimi };
