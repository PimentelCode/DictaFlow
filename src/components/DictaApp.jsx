import React, { useState, useEffect, useRef, useCallback } from 'react';
import logoTransparent from '../assets/logo_transparent.svg';
import useAudioRecorder from '../hooks/useAudioRecorder';
import useSettings from '../hooks/useSettings';
import useHistory from '../hooks/useHistory';

// ─── Constantes ──────────────────────────────────────────────
const WINDOW_WIDTH = 380;
const WINDOW_EXPANDED_HEIGHT = 460;
const CAPSULE_ONLY_WIDTH = 90;
const CAPSULE_ONLY_HEIGHT = 46;
const CAPSULE_EXPANDED_WIDTH = 360;
const CAPSULE_EXPANDED_HEIGHT = 60;
const SUCCESS_RESET_DELAY_MS = 2000;
const ERROR_RESET_DELAY_MS = 4000;
const TOAST_DURATION_MS = 2000;
const LONG_PRESS_MS = 1000;

export default function DictaApp() {
  // ─── Estados ─────────────────────────────────────────────
  const [status, setStatus] = useState('Idle');
  const [statusText, setStatusText] = useState('Pronto');
  const [isExpanded, setIsExpanded] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [activeTab, setActiveTab] = useState('settings');

  // Toasts
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [toastExiting, setToastExiting] = useState(false);

  // Confirmação inline para limpar histórico
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Long-press
  const longPressTimerRef = useRef(null);
  const isLongPressRef = useRef(false);

  // ─── Hooks customizados ──────────────────────────────────
  const { isRecording, startRecording: startAudioRecording, stopRecording: stopAudioRecording } = useAudioRecorder();
  const settings = useSettings();
  const { historyItems, addToHistory, clearHistory: doClearHistory } = useHistory();

  // ─── Refs ────────────────────────────────────────────────
  const statusRef = useRef(status);
  const modeRef = useRef(settings.mode);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { modeRef.current = settings.mode; }, [settings.mode]);

  const providerRef = useRef(settings.provider);
  const getActiveApiKeyRef = useRef(settings.getActiveApiKey);
  useEffect(() => { providerRef.current = settings.provider; }, [settings.provider]);
  useEffect(() => { getActiveApiKeyRef.current = settings.getActiveApiKey; }, [settings.getActiveApiKey]);

  // ─── Redimensionar janela ────────────────────────────────
  useEffect(() => {
    if (window.api && window.api.resizeWindow) {
      if (showDashboard) {
        window.api.resizeWindow(WINDOW_WIDTH, WINDOW_EXPANDED_HEIGHT);
      } else if (isExpanded) {
        window.api.resizeWindow(CAPSULE_EXPANDED_WIDTH, CAPSULE_EXPANDED_HEIGHT);
      } else {
        window.api.resizeWindow(CAPSULE_ONLY_WIDTH, CAPSULE_ONLY_HEIGHT);
      }
    }
  }, [isExpanded, showDashboard]);

  // ─── Atalho global do Electron ───────────────────────────
  useEffect(() => {
    if (window.api && window.api.onToggleRecord) {
      const unsubscribe = window.api.onToggleRecord(() => {
        const curStatus = statusRef.current;
        if (curStatus === 'Recording') {
          handleStopRecording();
        } else if (curStatus === 'Idle' || curStatus === 'Error' || curStatus === 'Success') {
          handleStartRecording();
        }
      });
      return unsubscribe;
    }
  }, []);

  // ─── Long Press Detection ────────────────────────────────
  const handlePointerDown = useCallback(() => {
    isLongPressRef.current = false;
    longPressTimerRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      setIsExpanded(prev => {
        const next = !prev;
        if (!next) {
          setShowDashboard(false);
          setShowClearConfirm(false);
        }
        return next;
      });
    }, LONG_PRESS_MS);
  }, []);

  const handlePointerUp = useCallback(() => {
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  }, []);

  const handlePointerLeave = useCallback(() => {
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  }, []);

  const handleCapsuleClick = useCallback(() => {
    if (isLongPressRef.current) {
      isLongPressRef.current = false;
      return;
    }
    const curStatus = statusRef.current;
    if (curStatus === 'Recording') {
      handleStopRecording();
    } else if (curStatus === 'Idle' || curStatus === 'Error' || curStatus === 'Success') {
      handleStartRecording();
    }
  }, []);

  // ─── Gravação ────────────────────────────────────────────
  const handleStartRecording = useCallback(async () => {
    const success = await startAudioRecording((audioBlob) => {
      processAudio(audioBlob);
    });
    if (success) {
      setStatus('Recording');
      setStatusText('Gravando...');
    } else {
      setStatus('Error');
      setStatusText('Erro Microfone');
      triggerToast('Erro ao acessar o microfone', true);
      setTimeout(() => {
        setStatus('Idle');
        setStatusText('Pronto');
      }, ERROR_RESET_DELAY_MS);
    }
  }, [startAudioRecording]);

  const handleStopRecording = useCallback(() => {
    stopAudioRecording();
  }, [stopAudioRecording]);

  // ─── Processamento de Áudio ──────────────────────────────
  const processAudio = async (audioBlob) => {
    setStatus('Processing');
    setStatusText('Processando IA...');
    const audioType = audioBlob.type || 'audio/webm';
    const reader = new FileReader();
    reader.readAsDataURL(audioBlob);
    reader.onloadend = async () => {
      try {
        const base64Audio = reader.result.split(',')[1];
        const response = await window.api.callAiApi({
          provider: providerRef.current,
          apiKey: getActiveApiKeyRef.current(),
          mode: modeRef.current,
          base64Audio,
          audioType
        });
        if (response.success) {
          handleDelivery(response.text);
        } else {
          handleError(response.error || 'Erro desconhecido');
        }
      } catch (err) {
        handleError(err.message);
      }
    };
  };

  // ─── Entrega de resultado ────────────────────────────────
  const handleDelivery = (text) => {
    if (!text || !text.trim()) {
      handleError('Áudio sem texto.');
      return;
    }
    setStatus('Success');
    setStatusText('Copiado!');
    addToHistory(text, modeRef.current);
    if (window.api && window.api.pasteText) {
      window.api.pasteText(text);
    }
    setTimeout(() => {
      setStatus('Idle');
      setStatusText('Pronto');
    }, SUCCESS_RESET_DELAY_MS);
  };

  // ─── Tratamento de erro ──────────────────────────────────
  const handleError = (msg) => {
    console.error('API Error:', msg);
    setStatus('Error');
    setStatusText(msg.length > 18 ? msg.slice(0, 15) + '...' : msg);
    triggerToast(`Erro: ${msg}`, true);
    setTimeout(() => {
      setStatus('Idle');
      setStatusText('Pronto');
    }, ERROR_RESET_DELAY_MS);
  };

  // ─── Dashboard ───────────────────────────────────────────
  const toggleDashboard = () => {
    const nextState = !showDashboard;
    setShowDashboard(nextState);
    setShowClearConfirm(false);
  };

  // ─── Toast ───────────────────────────────────────────────
  const triggerToast = (msg) => {
    setToastMessage(msg);
    setToastExiting(false);
    setShowToast(true);
    setTimeout(() => {
      setToastExiting(true);
      setTimeout(() => setShowToast(false), 300);
    }, TOAST_DURATION_MS);
  };

  // ─── Clipboard & Histórico ───────────────────────────────
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    triggerToast('Copiado!');
  };

  const pasteHistoryItem = (text) => {
    if (window.api && window.api.pasteText) {
      window.api.pasteText(text);
      triggerToast('Injetado!');
    }
  };

  const handleClearHistory = () => {
    doClearHistory();
    setShowClearConfirm(false);
    triggerToast('Histórico limpo!');
  };

  const handleSaveSettings = () => {
    settings.saveSettings();
    triggerToast('Configurações salvas!');
  };

  // ─── Estado visual ──────────────────────────────────────
  const capsuleStateClass =
    status === 'Recording' ? 'capsule-recording' :
    status === 'Processing' ? 'capsule-processing' :
    status === 'Success' ? 'capsule-success' :
    status === 'Error' ? 'capsule-error' : '';

  // ─── Render ──────────────────────────────────────────────
  return (
    <div className="main-layout">
      {/* Cápsula — o contorno é arrastável, o centro é clicável */}
      <div className={`capsule-container ${isExpanded ? 'expanded' : ''} ${capsuleStateClass}`}>
        {/* Zona clicável (no-drag) — gravar / long-press expandir */}
        <div
          className={`capsule-icon-wrapper interactive-element ${status === 'Recording' ? 'recording' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onClick={handleCapsuleClick}
          title="Clique: Gravar · Segure 1s: Abrir"
        >
          {status === 'Recording' ? (
            <div className="capsule-wave">
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
              <span className="wave-bar"></span>
            </div>
          ) : status === 'Processing' ? (
            <div className="capsule-spinner"></div>
          ) : (
            <svg className="capsule-waveform-icon" viewBox="0 0 160 64">
              <rect x="44"  y="24" width="3.5" height="16" rx="1.75" fill="currentColor" />
              <rect x="52"  y="20" width="3.5" height="24" rx="1.75" fill="currentColor" />
              <rect x="60"  y="16" width="3.5" height="32" rx="1.75" fill="currentColor" />
              <rect x="68"  y="12" width="3.5" height="40" rx="1.75" fill="currentColor" />
              <rect x="78"  y="9"  width="4"   height="46" rx="2"    fill="currentColor" />
              <rect x="88"  y="12" width="3.5" height="40" rx="1.75" fill="currentColor" />
              <rect x="96"  y="16" width="3.5" height="32" rx="1.75" fill="currentColor" />
              <rect x="104" y="20" width="3.5" height="24" rx="1.75" fill="currentColor" />
              <rect x="112" y="24" width="3.5" height="16" rx="1.75" fill="currentColor" />
            </svg>
          )}
        </div>

        {/* Controles — só visíveis após long press */}
        {isExpanded && (
          <>
            <div className={`status-text ${status === 'Recording' ? 'recording' : ''} ${status === 'Processing' ? 'processing' : ''}`}>
              {statusText}
            </div>

            <select
              className="mode-selector interactive-element"
              value={settings.mode}
              onChange={(e) => settings.setMode(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            >
              <option value="general">Geral</option>
              <option value="professional">E-mail</option>
              <option value="casual">WhatsApp</option>
              <option value="programming">Programação</option>
              <option value="prompt">Prompt IA</option>
            </select>

            <button
              className={`settings-btn interactive-element ${showDashboard ? 'active-dash' : ''}`}
              onClick={(e) => { e.stopPropagation(); toggleDashboard(); }}
              title="Ver Histórico / Configurações"
            >
              <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </>
        )}
      </div>

      {/* Painel Dashboard */}
      {showDashboard && (
        <div className="dashboard-panel interactive-element">
          <img src={logoTransparent} className="app-logo-header" alt="DictaFlow" />

          <div className="tab-navigation">
            <button className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
              IA & Modo
            </button>
            <button className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
              Histórico
            </button>
            <button className={`tab-btn ${activeTab === 'styles' ? 'active' : ''}`} onClick={() => setActiveTab('styles')}>
              Temas
            </button>
          </div>

          <div className="dashboard-content">
            {activeTab === 'settings' && (
              <div className="tab-panel">
                <div className="form-group">
                  <label className="form-label">Provedor</label>
                  <select className="form-select" value={settings.provider} onChange={(e) => settings.setProvider(e.target.value)}>
                    <option value="gemini">Google Gemini API (Direto)</option>
                    <option value="openai">OpenAI (Whisper + GPT)</option>
                    <option value="groq">Groq (Whisper + LLaMA)</option>
                  </select>
                </div>
                {settings.provider === 'gemini' && (
                  <div className="form-group">
                    <label className="form-label">Gemini API Key</label>
                    <input type="password" className="form-input" placeholder="AIzaSy..." value={settings.geminiKey} onChange={(e) => settings.setGeminiKey(e.target.value)} />
                  </div>
                )}
                {settings.provider === 'openai' && (
                  <div className="form-group">
                    <label className="form-label">OpenAI API Key</label>
                    <input type="password" className="form-input" placeholder="sk-proj-..." value={settings.openaiKey} onChange={(e) => settings.setOpenaiKey(e.target.value)} />
                  </div>
                )}
                {settings.provider === 'groq' && (
                  <div className="form-group">
                    <label className="form-label">Groq API Key</label>
                    <input type="password" className="form-input" placeholder="gsk_..." value={settings.groqKey} onChange={(e) => settings.setGroqKey(e.target.value)} />
                  </div>
                )}
                <button className="btn-save" onClick={handleSaveSettings}>Salvar</button>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="tab-panel history-panel">
                <div className="history-header">
                  <span>Ditados recentes</span>
                  {historyItems.length > 0 && !showClearConfirm && (
                    <button className="btn-clear-history" onClick={() => setShowClearConfirm(true)}>Limpar</button>
                  )}
                  {showClearConfirm && (
                    <div className="clear-confirm">
                      <span>Tem certeza?</span>
                      <button className="btn-confirm-yes" onClick={handleClearHistory}>Sim</button>
                      <button className="btn-confirm-no" onClick={() => setShowClearConfirm(false)}>Não</button>
                    </div>
                  )}
                </div>
                <div className="history-list">
                  {historyItems.length === 0 ? (
                    <div className="history-empty">Histórico vazio.</div>
                  ) : (
                    historyItems.map((item) => (
                      <div key={item.id} className="history-card">
                        <div className="history-card-header">
                          <span className="history-badge">{item.mode}</span>
                          <span className="history-time">{item.date ? `${item.date} · ` : ''}{item.timestamp}</span>
                        </div>
                        <div className="history-card-body">{item.text}</div>
                        <div className="history-card-footer">
                          <button className="btn-card-action" onClick={() => copyToClipboard(item.text)}>Copiar</button>
                          <button className="btn-card-action btn-paste-action" onClick={() => pasteHistoryItem(item.text)}>Colar</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'styles' && (
              <div className="tab-panel styles-panel">
                <label className="form-label">Escolha um Tema Visual</label>
                <div className="theme-grid">
                  <button className={`theme-card ${settings.theme === 'neon-purple' ? 'selected' : ''}`} onClick={() => settings.applyTheme('neon-purple')}>
                    <div className="theme-preview purple-gradient"></div>
                    <span>Neon Violet</span>
                  </button>
                  <button className={`theme-card ${settings.theme === 'cyber-green' ? 'selected' : ''}`} onClick={() => settings.applyTheme('cyber-green')}>
                    <div className="theme-preview green-gradient"></div>
                    <span>Emerald Cyber</span>
                  </button>
                  <button className={`theme-card ${settings.theme === 'ocean-blue' ? 'selected' : ''}`} onClick={() => settings.applyTheme('ocean-blue')}>
                    <div className="theme-preview blue-gradient"></div>
                    <span>Ocean Blue</span>
                  </button>
                  <button className={`theme-card ${settings.theme === 'monochrome' ? 'selected' : ''}`} onClick={() => settings.applyTheme('monochrome')}>
                    <div className="theme-preview mono-gradient"></div>
                    <span>Monochrome</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showToast && (
        <div className={`toast ${toastExiting ? 'toast-exit' : ''}`}>
          {toastMessage}
        </div>
      )}
    </div>
  );
}
