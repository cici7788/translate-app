/**
 * Main application controller.
 * Manages state, DOM wiring, and coordinates between API & Speech modules.
 */
const App = (() => {
  // ---- State ----
  const state = {
    inputText: '',
    targetLang: '英语',
    engine: 'deepseek',
    result: null, // { status: 'ok'|'unavailable', text: string }
    loading: false,
    debounceTimer: null,
  };

  // ---- DOM Elements ----
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    inputText: $('#inputText'),
    voiceBtn: $('#voiceBtn'),
    langGroup: $('#langGroup'),
    engineGroup: $('#engineGroup'),
    resultCard: $('#resultCard'),
    loadingBar: $('#loadingBar'),
    toast: $('#toast'),
  };

  // ---- Translation ----

  async function doTranslate() {
    if (!state.inputText.trim()) {
      showPlaceholder('💬', '输入文字开始翻译');
      return;
    }

    setLoading(true);

    const result = await TranslateAPI.translate(
      state.inputText.trim(),
      state.targetLang,
      state.engine
    );

    state.result = result;
    setLoading(false);
    renderResult();
  }

  function triggerTranslate() {
    // Debounce: wait 500ms after last trigger
    clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(doTranslate, 500);
  }

  // ---- Rendering ----

  function renderResult() {
    if (!state.result) {
      showPlaceholder('💬', '输入文字开始翻译');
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
              📋
            </button>
          </div>
        </div>`;
      return;
    }

    // Fallback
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

  // ---- Voice Input ----

  function setupVoiceInput() {
    if (!Speech.isSTTSupported()) {
      els.voiceBtn.classList.add('hidden');
      return;
    }

    els.voiceBtn.addEventListener('click', () => {
      const isListening = els.voiceBtn.classList.contains('listening');
      if (isListening) {
        Speech.stopListening();
        els.voiceBtn.classList.remove('listening');
        els.voiceBtn.textContent = '🎤';
        return;
      }

      els.voiceBtn.classList.add('listening');
      els.voiceBtn.textContent = '🔴';

      Speech.startListening({
        onResult: (text) => {
          els.inputText.value = text;
          state.inputText = text;
          els.voiceBtn.classList.remove('listening');
          els.voiceBtn.textContent = '🎤';
          triggerTranslate();
        },
        onError: (msg) => {
          showToast(msg);
          els.voiceBtn.classList.remove('listening');
          els.voiceBtn.textContent = '🎤';
        },
        onStart: () => {
          showToast('正在聆听...', 1500);
        },
        onEnd: () => {
          // Recognition ended (could be after a result or timeout)
        },
      });
    });
  }

  // ---- Language & Engine Selectors ----

  function setupSelectors() {
    // Language buttons
    els.langGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lang]');
      if (!btn) return;
      if (state.loading) return;

      els.langGroup.querySelectorAll('.btn-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.targetLang = btn.dataset.lang;
      savePreferences();
      if (state.inputText.trim()) {
        triggerTranslate();
      }
    });

    // Engine buttons
    els.engineGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-engine]');
      if (!btn) return;
      if (state.loading) return;

      els.engineGroup.querySelectorAll('.btn-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.engine = btn.dataset.engine;
      savePreferences();
      if (state.inputText.trim()) {
        triggerTranslate();
      }
    });
  }

  // ---- Text Input ----

  function setupTextInput() {
    els.inputText.addEventListener('input', () => {
      state.inputText = els.inputText.value;
      triggerTranslate();
    });
  }

  // ---- Preferences Persistence ----

  function savePreferences() {
    try {
      localStorage.setItem('translate-prefs', JSON.stringify({
        targetLang: state.targetLang,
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
          // Update UI
          els.langGroup.querySelectorAll('.btn-chip').forEach((b) => {
            b.classList.toggle('active', b.dataset.lang === saved.targetLang);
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
      // Ctrl+Enter or Cmd+Enter to force translate immediately (no debounce)
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(state.debounceTimer);
        state.inputText = els.inputText.value;
        doTranslate();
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
    Speech.preloadVoices();
    setupTextInput();
    setupSelectors();
    setupVoiceInput();
    setupKeyboard();
    registerSW();

    // If TTS is not supported, the speaker buttons will be hidden via CSS+JS check
    if (!Speech.isTTSSupported()) {
      console.info('Text-to-Speech is not available in this browser');
    }

    console.log('🌐 口语化翻译工具 ready');
    console.log(`   Engine: ${state.engine} | Target: ${state.targetLang}`);
    console.log(`   STT: ${Speech.isSTTSupported() ? '✅' : '❌'} | TTS: ${Speech.isTTSSupported() ? '✅' : '❌'}`);
  }

  return { init, speakResult, copyResult, triggerTranslate };
})();

// Boot when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => App.init());
} else {
  App.init();
}
