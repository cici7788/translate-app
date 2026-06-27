require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { translateDeepSeek } = require('./services/deepseek');
const { translateQwen } = require('./services/qwen');
const { translateKimi } = require('./services/kimi');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('../frontend'));

// Map engine name to service function
const engines = {
  deepseek: translateDeepSeek,
  qwen: translateQwen,
  kimi: translateKimi,
};

// POST /api/translate
app.post('/api/translate', async (req, res) => {
  const { text, targetLang, engine, scene } = req.body;

  // Validate input
  if (!text || !text.trim()) {
    return res.status(400).json({ status: 'error', reason: 'text is required' });
  }
  if (!targetLang) {
    return res.status(400).json({ status: 'error', reason: 'targetLang is required' });
  }
  if (!engine || !engines[engine]) {
    return res.status(400).json({
      status: 'error',
      reason: `Invalid engine: "${engine}". Supported: ${Object.keys(engines).join(', ')}`,
    });
  }

  try {
    const result = await engines[engine](text.trim(), targetLang, scene || 'chat');
    return res.json(result);
  } catch (err) {
    console.error(`[${engine}] Translation error:`, err.message);
    return res.json({
      status: 'unavailable',
      reason: err.message,
    });
  }
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`🚀 Translation proxy server running on http://localhost:${PORT}`);
  console.log(`   DeepSeek:  ${process.env.DEEPSEEK_API_KEY ? '✅ configured' : '❌ not configured'}`);
  console.log(`   Qwen:      ${process.env.DASHSCOPE_API_KEY ? '✅ configured' : '❌ not configured'}`);
  console.log(`   Kimi:      ${process.env.KIMI_API_KEY ? '✅ configured' : '❌ not configured (reserved)'}`);
});
