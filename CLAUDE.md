# 口语化翻译工具 (Colloquial Translation PWA)

## 项目简介

一个多引擎口语化翻译 PWA 网页应用。用户输入中文，选择目标语言和翻译引擎后，获得**像母语者日常聊天/社交媒体发言一样自然**的翻译结果（口语化、地道，而非书面语直译）。

## 技术架构

```
[前端 PWA] ←→ [Node.js/Express 后端代理] ←→ [DeepSeek / 通义千问 API]
     ↑                        ↑
  手机/桌面浏览器        保管 API Key，转发请求
  可添加到主屏幕          部署在 Render 免费档
```

- **前端**：纯 HTML/CSS/JS（无框架），响应式深色主题，PWA 支持（manifest.json + Service Worker）
- **后端**：Node.js + Express，单一 `/api/translate` 接口，按引擎字段只调用对应的一个模型 API
- **部署**：Render 免费档 Web Service，自动从 GitHub 部署
  - GitHub: https://github.com/cici7788/translate-app
  - 线上: https://translate-app-kk9n.onrender.com
- **安全**：API Key 只存在于 Render 环境变量，绝不出现在前端代码中

## 翻译引擎状态

| 引擎 | 状态 | 说明 |
|------|------|------|
| DeepSeek (`deepseek`) | ✅ 已接入 | `deepseek-chat` 模型，API: `api.deepseek.com` |
| 通义千问 (`qwen`) | ✅ 已接入 | `qwen-plus` 模型，API: `dashscope.aliyuncs.com` |
| Kimi (`kimi`) | ❌ 预留通道 | 界面可选中，选中后显示"暂不可用"，后端检测到无 API Key 直接返回 unavailable |

## 目标语言

英语、日语、韩语、俄语、法语、西班牙语、德语（共 7 种）。TTS 语音合成按 BCP 47 语言码匹配对应语音。

## 已实现功能清单

### 翻译触发
- **手动翻译按钮**：点击"🌐 翻译"按钮（或 Ctrl+Enter）才发起翻译请求，不是输入即翻译
- **翻译后自动清空输入框**：翻译成功后清空输入框，方便连续输入下一句；结果区保留显示直到被新结果覆盖
- **切换选项自动重翻**：切换目标语言/引擎/场景时，自动用"上一次翻译成功的原文"（`lastTranslatedText` 状态变量）重新发起翻译，用户不用重新点按钮。只在翻译全新内容时才需要手动点翻译按钮

### 场景选择
- 三种场景：💬 日常聊天 / 💼 工作场合 / 📱 社交媒体发帖
- 影响翻译 prompt 中的语气描述和 emoji 使用规则
- 选择会被 localStorage 记住，默认"日常聊天"
- 数据流：前端 scene → POST /api/translate → 后端 systemPrompt 按场景插入对应描述

### 历史记录
- 存储：浏览器 `localStorage`（手机和电脑记录不互通）
- 自动过期：超过 7 天的记录自动清理
- 搜索：实时过滤匹配原文或译文的记录
- 删除：每条记录右侧有删除按钮
- 点击历史记录：将原文回填输入框 + 自动切换到对应的语言/场景/引擎
- 入口：header 右上角 📋 按钮 → 右侧滑出抽屉面板

### 语音输入
- 点击话筒 🎤 开始 → 按钮变红脉动 → 持续监听（continuous 模式）
- 再点一次结束 → 按钮恢复，文字留在输入框
- 兼容降级：不支持 Web Speech API 时隐藏话筒按钮
- 语音输出（TTS）：翻译结果旁 🔊 按钮，按目标语言朗读

### 其他
- 翻译结果复制按钮（标准重叠方块 SVG 图标）
- 翻译引擎不可用时显示"暂不可用"（不崩溃不影响其他引擎）
- PWA：可添加到手机主屏幕，离线缓存

## 已知问题

### iOS 语音识别 "aborted" 错误
- **症状**：iOS（包括 iOS 上的 Chrome，因为 iOS 所有浏览器底层都是 WebKit）语音识别经常报 "aborted" 错误
- **原因**：WebKit 对 `continuous: true` 持续监听模式支持不稳定
- **当前状态**：暂时搁置，未彻底解决。speech.js 的 `onerror` 中已加了 `"aborted"` / `"no-speech"` 静默过滤（不弹 toast），app.js 中有 `isManualStop` 标志位和 3 次重试逻辑——但**需要验证这套容错逻辑在 iOS 上是否真的生效**。如果下次继续排查，从 `speech.js` 的 `onerror` 和 `app.js` 的 `onEnd` 回调入手

## 项目结构

```
translate-app/
├── frontend/
│   ├── index.html              # 主页面
│   ├── manifest.json           # PWA 清单
│   ├── sw.js                   # Service Worker（离线缓存）
│   ├── css/style.css           # 深色主题，响应式
│   ├── js/
│   │   ├── app.js              # 主控：状态管理、DOM、翻译、历史、语音
│   │   ├── api.js              # /api/translate 请求封装
│   │   └── speech.js           # Web Speech API（STT + TTS 封装）
│   └── icons/                  # PWA 图标（PNG + SVG）
├── backend/
│   ├── server.js               # Express 入口 + 路由 + 静态文件服务
│   ├── services/
│   │   ├── systemPrompt.js     # 统一口语化翻译 Prompt 模板（含场景参数）
│   │   ├── deepseek.js         # DeepSeek API 调用（OpenAI 兼容格式）
│   │   ├── qwen.js             # 通义千问 API 调用
│   │   └── kimi.js             # Kimi 预留（无 Key 时返回 unavailable）
│   ├── package.json
│   └── .env.example            # 环境变量模板
├── render.yaml                 # Render Blueprint 配置文件
├── .gitignore
└── README.md
```

## 环境变量

在 Render 后台配置（不在代码里）：

| 变量 | 说明 |
|------|------|
| `DEEPSEEK_API_KEY` | DeepSeek API 密钥 (platform.deepseek.com) |
| `DASHSCOPE_API_KEY` | 通义千问 API 密钥 (dashscope.aliyun.com) |
| `KIMI_API_KEY` | Kimi API 密钥 — 暂不配置，留空 |

## 部署流程

1. 本地改完代码后 `git push` 到 GitHub
2. Render 配置了自动部署，正常情况下 push 后会自动重新构建
3. 如果没有自动触发：去 [Render Dashboard](https://dashboard.render.com) → translate-app → **Manual Deploy** → **Deploy latest commit**

## 后端 API

```
POST /api/translate
Content-Type: application/json

{
  "text": "你好世界",        // 必填：中文原文
  "targetLang": "英语",       // 必填：目标语言
  "engine": "deepseek",       // 必填：引擎 (deepseek | kimi | qwen)
  "scene": "chat"             // 可选：场景 (chat | work | social)，默认 chat
}

成功: { "status": "ok", "result": "yo wassup world" }
不可用: { "status": "unavailable", "reason": "..." }
