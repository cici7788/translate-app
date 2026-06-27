const { buildSystemPrompt } = require('./systemPrompt');

/**
 * DeepSeek translation service.
 * API docs: https://platform.deepseek.com/api-docs
 */
async function translateDeepSeek(text, targetLang, scene) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return { status: 'unavailable', reason: 'DEEPSEEK_API_KEY is not configured' };
  }

  const systemPrompt = buildSystemPrompt(targetLang, scene);
  const userMessage = `${text}\n\n请把以上内容翻译成${targetLang}`;

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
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
    throw new Error(`DeepSeek API error ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const result = data.choices?.[0]?.message?.content?.trim();

  if (!result) {
    throw new Error('DeepSeek returned empty response');
  }

  return { status: 'ok', result };
}

module.exports = { translateDeepSeek };
