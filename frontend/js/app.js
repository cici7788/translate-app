/**
 * Main application controller.
 * Manages state, DOM wiring, and coordinates between API & Speech modules.
 */
const App = (() => {
  // ---- State ----
  const state = {
    inputText: '',
    lastTranslatedText: '', // cached source text for auto-re-translate on selector switch
    targetLang: '英语',
    scene: 'chat',
    engine: 'deepseek',
    result: null, // { status: 'ok'|'unavailable', text: string }
    loading: false,
  };

  // ---- DOM Elements ----
  const $ = (sel) => document.querySelector(sel);

  const els = {
    inputText: $('#inputText'),
    translateBtn: $('#translateBtn'),
    voiceBtn: $('#voiceBtn'),
    langGroup: $('#langGroup'),
    sceneGroup: $('#sceneGroup'),
    engineGroup: $('#engineGroup'),
    resultCard: $('#resultCard'),
    loadingBar: $('#loadingBar'),
    toast: $('#toast'),
    historyBtn: $('#historyBtn'),
    historyDrawer: $('#historyDrawer'),
    drawerOverlay: $('#drawerOverlay'),
    historySearch: $('#historySearch'),
    historyList: $('#historyList'),
    historyEmpty: $('#historyEmpty'),
  };

  // ---- Translate button enable/disable ----

  function updateTranslateBtn() {
    const hasText = els.inputText.value.trim().length > 0;
    els.translateBtn.disabled = !hasText || state.loading;
  }

  // ---- Translation ----
  // overrideText: if provided, translate this text instead of reading from input
  // (used for auto-re-translate when switching language/scene/engine)
  async function doTranslate(overrideText) {
    const isRetranslate = !!overrideText;
    const sourceText = overrideText || els.inputText.value.trim();
    if (!sourceText) return;

    setLoading(true);
    els.translateBtn.disabled = true;

    const targetLang = state.targetLang;
    const engine = state.engine;
    const scene = state.scene;

    const result = await TranslateAPI.translate(sourceText, targetLang, engine, scene);

    state.result = result;
    setLoading(false);

    if (result.status === 'ok' && result.result) {
      if (!isRetranslate) {
        // Manual translate: clear input and remember the text
        els.inputText.value = '';
        state.inputText = '';
        state.lastTranslatedText = sourceText;
      }
      // Auto re-translate: keep input as-is, lastTranslatedText unchanged
      updateTranslateBtn();
      saveHistory(sourceText, targetLang, scene, engine, result.result);
    }
    updateTranslateBtn();
    renderResult();
  }

  // ---- Rendering ----

  function renderResult() {
    if (!state.result) {
      showPlaceholder('💬', '输入文字，点击「翻译」按钮');
      return;
    }

    if (state.result.status === 'unavailable') {
      els.resultCard.className = 'result-card unavailable';
      els.resultCard.innerHTML = `
        <div class="result-unavailable">
          <span class="unavailable-icon">🚫</span>
          <p class="unavailable-text">暂不可用</p>
          <p class="unavailable-hint">该引擎暂未配置或服务异常，请切换到其他引擎</p>
        </div>`;
      return;
    }

    if (state.result.status === 'ok' && state.result.result) {
      els.resultCard.className = 'result-card success';
      els.resultCard.innerHTML = `
        <div class="result-content">
          <p class="result-text">${escapeHtml(state.result.result)}</p>
          <div class="result-actions">
            <button
              class="btn-icon btn-speak ${Speech.isTTSSupported() ? '' : 'hidden'}"
              title="朗读翻译"
              aria-label="朗读翻译"
              onclick="App.speakResult()"
            >
              🔊
            </button>
            <button
              class="btn-icon btn-copy"
              title="复制翻译"
              aria-label="复制翻译"
              onclick="App.copyResult()"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
              </svg>
            </button>
          </div>
        </div>`;
      return;
    }

    showPlaceholder('⚠️', '未知状态');
  }

  function showPlaceholder(icon, text) {
    state.result = null;
    els.resultCard.className = 'result-card placeholder';
    els.resultCard.innerHTML = `
      <div class="result-placeholder">
        <span class="placeholder-icon">${icon}</span>
        <p>${text}</p>
      </div>`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- Loading ----

  function setLoading(on) {
    state.loading = on;
    els.loadingBar.classList.toggle('hidden', !on);
  }

  // ---- Voice Output ----

  function speakResult() {
    if (!state.result || state.result.status !== 'ok' || !state.result.result) return;
    Speech.speak(state.result.result, state.targetLang);
  }

  // ---- Copy ----

  async function copyResult() {
    if (!state.result || state.result.status !== 'ok' || !state.result.result) return;
    try {
      await navigator.clipboard.writeText(state.result.result);
      showToast('✅ 已复制到剪贴板', 1500);
    } catch (_) {
      showToast('❌ 复制失败，请手动复制', 2000);
    }
  }

  // ---- Toast ----

  let toastTimer = null;
  function showToast(msg, duration = 3000) {
    clearTimeout(toastTimer);
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, duration);
  }

  // ---- History Management ----

  const HISTORY_KEY = 'translate-history';
  const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  function getHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(source, targetLang, scene, engine, result) {
    const records = getHistory();
    records.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      source,
      targetLang,
      scene,
      engine,
      result,
      time: Date.now(),
    });
    // Keep max 200 records
    const trimmed = records.slice(0, 200);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch (_) { /* quota exceeded — oldest records get dropped */ }
  }

  function deleteHistory(id) {
    const records = getHistory().filter((r) => r.id !== id);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
    } catch (_) { /* ignore */ }
    renderHistoryList();
  }

  function cleanExpired() {
    const cutoff = Date.now() - MAX_AGE_MS;
    const records = getHistory().filter((r) => r.time > cutoff);
    if (records.length < getHistory().length) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
      } catch (_) { /* ignore */ }
    }
  }

  // ---- History Drawer ----

  function openHistory() {
    els.historyDrawer.classList.remove('hidden');
    els.drawerOverlay.classList.remove('hidden');
    els.historySearch.value = '';
    renderHistoryList();
    // Focus search on open
    setTimeout(() => els.historySearch.focus(), 300);
  }

  function closeHistory() {
    els.historyDrawer.classList.add('hidden');
    els.drawerOverlay.classList.add('hidden');
  }

  function renderHistoryList(filterText) {
    const records = getHistory();
    const filtered = filterText
      ? records.filter(
          (r) =>
            r.source.toLowerCase().includes(filterText.toLowerCase()) ||
            r.result.toLowerCase().includes(filterText.toLowerCase())
        )
      : records;

    if (filtered.length === 0) {
      els.historyList.innerHTML = '';
      els.historyEmpty.classList.remove('hidden');
      return;
    }

    els.historyEmpty.classList.add('hidden');
    els.historyList.innerHTML = filtered
      .map(
        (r) => `
        <div class="history-item" data-id="${r.id}" onclick="App.selectHistory('${r.id}')">
          <button class="history-delete" onclick="event.stopPropagation();App.deleteHistoryItem('${r.id}')" title="删除">✕</button>
          <div class="history-source">${escapeHtml(r.source)}</div>
          <div class="history-result">→ ${escapeHtml(r.result)}</div>
          <div class="history-meta">
            <span>${langFlag(r.targetLang)} ${r.targetLang}</span>
            <span class="history-meta-sep">·</span>
            <span>${sceneLabel(r.scene)}</span>
            <span class="history-meta-sep">·</span>
            <span>${engineLabel(r.engine)}</span>
            <span class="history-meta-sep">·</span>
            <span>${timeAgo(r.time)}</span>
          </div>
        </div>`
      )
      .join('');
  }

  function selectHistory(id) {
    const record = getHistory().find((r) => r.id === id);
    if (!record) return;

    // Fill input with source text
    els.inputText.value = record.source;
    state.inputText = record.source;
    state.lastTranslatedText = record.source; // so future selector switches can auto-re-translate
    updateTranslateBtn();

    // Switch to matching language
    els.langGroup.querySelectorAll('.btn-chip').forEach((b) => {
      const match = b.dataset.lang === record.targetLang;
      b.classList.toggle('active', match);
      if (match) state.targetLang = record.targetLang;
    });

    // Switch to matching scene
    if (record.scene) {
      els.sceneGroup.querySelectorAll('.btn-chip').forEach((b) => {
        const match = b.dataset.scene === record.scene;
        b.classList.toggle('active', match);
        if (match) state.scene = record.scene;
      });
    }

    // Switch to matching engine
    els.engineGroup.querySelectorAll('.btn-chip').forEach((b) => {
      const match = b.dataset.engine === record.engine;
      b.classList.toggle('active', match);
      if (match) state.engine = record.engine;
    });

    savePreferences();
    closeHistory();
    // Focus on translate button
    els.translateBtn.focus();
  }

  function deleteHistoryItem(id) {
    deleteHistory(id);
  }

  // ---- Helpers ----

  function langFlag(lang) {
    const map = {
      '英语': '🇺🇸', '日语': '🇯🇵', '韩语': '🇰🇷', '俄语': '🇷🇺',
      '法语': '🇫🇷', '西班牙语': '🇪🇸', '德语': '🇩🇪',
    };
    return map[lang] || '';
  }

  function engineLabel(engine) {
    const map = { deepseek: '🦈 DeepSeek', kimi: '🌟 Kimi', qwen: '☁️ 通义千问' };
    return map[engine] || engine;
  }

  function sceneLabel(scene) {
    const map = { chat: '💬 日常聊天', work: '💼 工作场合', social: '📱 社交媒体' };
    return map[scene] || scene || '💬 日常聊天';
  }

  function timeAgo(ts) {
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return `${min} 分钟前`;
    const hrs = Math.floor(min / 60);
    if (hrs < 24) return `${hrs} 小时前`;
    const days = Math.floor(hrs / 24);
    if (days <= 7) return `${days} 天前`;
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  // ---- Voice Input ----

  function setupVoiceInput() {
    if (!Speech.isSTTSupported()) {
      els.voiceBtn.classList.add('hidden');
      return;
    }

    let isRecording = false;

    function startRecording() {
      isRecording = true;
      els.voiceBtn.classList.add('listening');
      els.voiceBtn.textContent = '🔴';
      showToast('🎙️ 录音中，再次点击停止', 2000);

      Speech.startListening({
        onInterimResult: (text) => {
          // Live update the input box with current transcript (overwrite)
          els.inputText.value = text;
          state.inputText = text;
          updateTranslateBtn();
        },
        onError: (msg) => {
          showToast(msg);
          stopRecordingUI();
        },
        onStart: () => {},
        onEnd: () => {
          // Recording ended (user stopped, or browser timed out)
          stopRecordingUI();
        },
      });
    }

    function stopRecording() {
      Speech.stopListening();
      stopRecordingUI();
      // Text stays in input box — user reviews and clicks translate manually
    }

    function stopRecordingUI() {
      isRecording = false;
      els.voiceBtn.classList.remove('listening');
      els.voiceBtn.textContent = '🎤';
    }

    els.voiceBtn.addEventListener('click', () => {
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    });
  }

  // ---- Language & Engine Selectors ----

  function setupSelectors() {
    // Language buttons — re-translate with last text if available
    els.langGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lang]');
      if (!btn) return;
      if (state.loading) return;

      els.langGroup.querySelectorAll('.btn-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.targetLang = btn.dataset.lang;
      savePreferences();
      if (state.lastTranslatedText) {
        doTranslate(state.lastTranslatedText);
      }
    });

    // Scene buttons — re-translate with last text if available
    els.sceneGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-scene]');
      if (!btn) return;
      if (state.loading) return;

      els.sceneGroup.querySelectorAll('.btn-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.scene = btn.dataset.scene;
      savePreferences();
      if (state.lastTranslatedText) {
        doTranslate(state.lastTranslatedText);
      }
    });

    // Engine buttons — re-translate with last text if available
    els.engineGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-engine]');
      if (!btn) return;
      if (state.loading) return;

      els.engineGroup.querySelectorAll('.btn-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.engine = btn.dataset.engine;
      savePreferences();
      if (state.lastTranslatedText) {
        doTranslate(state.lastTranslatedText);
      }
    });
  }

  // ---- Text Input ----

  function setupTextInput() {
    // Only track state and enable/disable translate button, no auto-translate
    els.inputText.addEventListener('input', () => {
      state.inputText = els.inputText.value;
      updateTranslateBtn();
    });
  }

  // ---- Translate Button ----

  function setupTranslateBtn() {
    els.translateBtn.addEventListener('click', () => {
      doTranslate();
    });
  }

  // ---- History Button ----

  function setupHistoryBtn() {
    els.historyBtn.addEventListener('click', openHistory);
    els.historySearch.addEventListener('input', () => {
      renderHistoryList(els.historySearch.value.trim());
    });
    // Close drawer on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.historyDrawer.classList.contains('hidden')) {
        closeHistory();
      }
    });
  }

  // ---- Preferences Persistence ----

  function savePreferences() {
    try {
      localStorage.setItem('translate-prefs', JSON.stringify({
        targetLang: state.targetLang,
        scene: state.scene,
        engine: state.engine,
      }));
    } catch (_) { /* localStorage may be unavailable */ }
  }

  function loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem('translate-prefs'));
      if (saved) {
        if (saved.targetLang) {
          state.targetLang = saved.targetLang;
          els.langGroup.querySelectorAll('.btn-chip').forEach((b) => {
            b.classList.toggle('active', b.dataset.lang === saved.targetLang);
          });
        }
        if (saved.scene) {
          state.scene = saved.scene;
          els.sceneGroup.querySelectorAll('.btn-chip').forEach((b) => {
            b.classList.toggle('active', b.dataset.scene === saved.scene);
          });
        }
        if (saved.engine) {
          state.engine = saved.engine;
          els.engineGroup.querySelectorAll('.btn-chip').forEach((b) => {
            b.classList.toggle('active', b.dataset.engine === saved.engine);
          });
        }
      }
    } catch (_) { /* ignore */ }
  }

  // ---- Keyboard Shortcut ----

  function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
      // Ctrl+Enter or Cmd+Enter to translate
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!state.loading && els.inputText.value.trim()) {
          doTranslate();
        }
      }
    });
  }

  // ---- Service Worker ----

  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('[SW] Registered:', reg.scope))
        .catch((err) => console.warn('[SW] Registration failed:', err));
    }
  }

  // ---- Init ----

  function init() {
    loadPreferences();
    cleanExpired();
    Speech.preloadVoices();
    setupTextInput();
    setupTranslateBtn();
    setupSelectors();
    setupVoiceInput();
    setupHistoryBtn();
    setupKeyboard();
    registerSW();
    updateTranslateBtn();

    if (!Speech.isTTSSupported()) {
      console.info('Text-to-Speech is not available in this browser');
    }

    console.log('🌐 口语化翻译工具 ready');
    console.log(`   Engine: ${state.engine} | Target: ${state.targetLang}`);
    console.log(`   STT: ${Speech.isSTTSupported() ? '✅' : '❌'} | TTS: ${Speech.isTTSSupported() ? '✅' : '❌'}`);
  }

  // ---- Public API ----
  return {
    init,
    speakResult,
    copyResult,
    openHistory,
    closeHistory,
    selectHistory,
    deleteHistoryItem,
  };
})();

// Boot when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => App.init());
} else {
  App.init();
}
