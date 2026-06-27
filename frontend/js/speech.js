/**
 * Web Speech API wrapper for voice input (STT) and voice output (TTS).
 * All methods degrade gracefully when the browser doesn't support the API.
 */
const Speech = (() => {
  // ---------- Speech-to-Text (Voice Input) ----------

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;

  /** Check if STT is available */
  function isSTTSupported() {
    return !!SpeechRecognition;
  }

  /**
   * Start continuous listening for Chinese speech.
   * Interim results are streamed in real time; recording continues until
   * stopListening() is called (no auto-stop on pauses).
   * @param {function} onInterimResult - Callback with full transcript (final + interim)
   * @param {function} onError - Callback with error message (string)
   * @param {function} onStart - Callback when recognition starts
   * @param {function} onEnd - Callback when recognition ends
   */
  function startListening({ onInterimResult, onError, onStart, onEnd }) {
    if (!isSTTSupported()) {
      onError && onError('此浏览器不支持语音输入，请手动输入文字');
      return;
    }

    try {
      // Cancel any ongoing recognition
      if (recognition) {
        recognition.abort();
      }

      recognition = new SpeechRecognition();
      recognition.lang = 'zh-CN';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => onStart && onStart();
      recognition.onend = () => onEnd && onEnd();
      recognition.onerror = (event) => {
        let msg;
        switch (event.error) {
          case 'not-allowed':
            msg = '没有麦克风权限，请在浏览器设置中允许访问麦克风';
            break;
          case 'no-speech':
            msg = '没有检测到语音，请再试一次';
            break;
          case 'audio-capture':
            msg = '无法访问麦克风设备';
            break;
          case 'network':
            msg = '网络连接问题，语音识别不可用';
            break;
          default:
            msg = `语音识别出错: ${event.error}`;
        }
        onError && onError(msg);
      };
      recognition.onresult = (event) => {
        // Build transcript from ALL results (not just from resultIndex).
        // results are updated in-place by the browser — no duplication.
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        console.log('[STT] onresult — segments:', event.results.length, 'resultIndex:', event.resultIndex, 'transcript:', transcript);
        onInterimResult && onInterimResult(transcript);
      };

      recognition.start();
    } catch (err) {
      onError && onError(`语音识别启动失败: ${err.message}`);
    }
  }

  /** Gracefully stop ongoing recognition (processing final results) */
  function stopListening() {
    if (recognition) {
      try {
        recognition.stop();
      } catch (_) {
        // Already stopped
      }
      recognition = null;
    }
  }

  // ---------- Text-to-Speech (Voice Output) ----------

  /** Check if TTS is available */
  function isTTSSupported() {
    return !!window.speechSynthesis;
  }

  /** Map our language labels to BCP 47 voice language codes */
  const LANG_TO_CODE = {
    '英语': 'en-US',
    '日语': 'ja-JP',
    '韩语': 'ko-KR',
    '俄语': 'ru-RU',
    '法语': 'fr-FR',
    '西班牙语': 'es-ES',
    '德语': 'de-DE',
  };

  /**
   * Speak the given text in the target language.
   * @param {string} text - Text to speak
   * @param {string} targetLang - Target language name (英语, etc.)
   */
  function speak(text, targetLang) {
    if (!isTTSSupported()) {
      console.warn('Speech synthesis is not supported in this browser');
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG_TO_CODE[targetLang] || 'en-US';
    utterance.rate = 0.95; // Slightly slower for clarity
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Try to find a voice matching the target language
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find((v) => v.lang.startsWith(utterance.lang.split('-')[0]));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  /**
   * Preload voices (call on page load or user interaction).
   * Some browsers (Chrome) load voices asynchronously.
   */
  function preloadVoices() {
    if (!isTTSSupported()) return;
    // Trigger voice loading
    window.speechSynthesis.getVoices();
    // Chrome loads voices async
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  }

  return { isSTTSupported, isTTSSupported, startListening, stopListening, speak, preloadVoices };
})();
