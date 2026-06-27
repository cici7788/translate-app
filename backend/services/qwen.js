const { buildSystemPrompt } = require('./systemPrompt');

/**
 * Tongyi Qianwen (DashScope) translation service.
 * API docs: https://help.aliyun.com/zh/model-studio/
 * Uses OpenAI-compatible endpoint.
 */
async function translateQwen(text, targetLang, scene) {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    return { status: 'unavailable', reason: 'DASHSCOPE_API_KEY is not configured' };
  }

  const systemPrompt = buildSystemPrompt(targetLang, scene);
  const userMessage = `${text}\n\n请把以上内容翻译成${targetLang}`;

  const response = await fetch(
    'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'qwen-plus',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.9,
        max_tokens: 1024,
      }),
    }
  );

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Qwen API error ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const result = data.choices?.[0]?.message?.content?.trim();

  if (!result) {
    throw new Error('Qwen returned empty response');
  }

  return { status: 'ok', result };
}

module.exports = { translateQwen };
