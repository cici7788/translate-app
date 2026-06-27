# 🌐 口语化翻译工具

多引擎口语化翻译 PWA — 支持 DeepSeek、通义千问（Kimi 预留），翻译风格自然地道，像母语者聊天一样。

## 功能

- ✍️ **文字输入** + 🎤 **语音输入**（浏览器 Web Speech API）
- 🔄 多引擎支持：**DeepSeek**（默认）/ Kimi（预留）/ 通义千问
- 🌍 多语言：英语 / 俄语 / 法语 / 日语
- 🗣️ 翻译结果朗读（Web Speech Synthesis）
- 📱 PWA 可安装到手机主屏幕
- 🌙 深色主题，响应式设计

## 快速开始

### 1. 准备 API Key

申请以下平台的 API Key（Kimi 暂不需要）：

- **DeepSeek**: https://platform.deepseek.com
- **通义千问（DashScope）**: https://dashscope.aliyun.com

### 2. 配置环境变量

```bash
cd backend
cp .env.example .env
# 编辑 .env，填入你的 API Key
```

### 3. 安装 & 启动

```bash
cd backend
npm install
npm start
```

访问 http://localhost:3000

## 项目结构

```
translate-app/
├── frontend/           # PWA 前端
│   ├── index.html
│   ├── manifest.json
│   ├── sw.js
│   ├── css/style.css
│   ├── js/
│   │   ├── app.js      # 主控制器
│   │   ├── api.js      # API 客户端
│   │   └── speech.js   # 语音输入/输出
│   └── icons/
├── backend/            # Express 代理服务
│   ├── server.js
│   ├── services/
│   │   ├── deepseek.js
│   │   ├── qwen.js
│   │   ├── kimi.js
│   │   └── systemPrompt.js
│   ├── .env.example
│   └── package.json
└── README.md
```

## API

```
POST /api/translate
Content-Type: application/json

{
  "text": "你好世界",
  "targetLang": "英语",
  "engine": "deepseek"
}

Response (ok):
{ "status": "ok", "result": "yo wassup world 🔥" }

Response (unavailable):
{ "status": "unavailable", "reason": "DEEPSEEK_API_KEY is not configured" }
```

## License

MIT
