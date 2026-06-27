/**
 * API client for the translation backend.
 */
const TranslateAPI = (() => {
  const BASE = '/api/translate';

  /**
   * Translate text via the backend proxy.
   * @param {string} text - Chinese text to translate
   * @param {string} targetLang - Target language name (英语, 俄语, 法语, 日语)
   * @param {string} engine - Engine key (deepseek, kimi, qwen)
   * @param {string} scene - Scene key (chat, work, social)
   * @returns {Promise<{status: string, result?: string, reason?: string}>}
   */
  async function translate(text, targetLang, engine, scene) {
    const res = await fetch(BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, targetLang, engine, scene }),
    });

    if (!res.ok) {
      // HTTP-level error (e.g. validation, server down)
      const err = await res.json().catch(() => ({ reason: `HTTP ${res.status}` }));
      return { status: 'unavailable', reason: err.reason || `Server error (${res.status})` };
    }

    return res.json();
  }

  return { translate };
})();
