import React, { useState, useEffect, useRef, useCallback } from 'react';
import logoTransparent from '../assets/logo_transparent.png';
import useAudioRecorder from '../hooks/useAudioRecorder';
import useSettings from '../hooks/useSettings';
import useHistory from '../hooks/useHistory';

// ─── Constantes ──────────────────────────────────────────────
const WINDOW_WIDTH = 380;
const WINDOW_COLLAPSED_HEIGHT = 70;
const WINDOW_EXPANDED_HEIGHT = 460;
const SUCCESS_RESET_DELAY_MS = 2000;
const ERROR_RESET_DELAY_MS = 4000;
const TOAST_DURATION_MS = 2000;

export default function DictaApp() {
  // ─── Estados ─────────────────────────────────────────────
  const [status, setStatus] = useState('Idle'); // Idle, Recording, Processing, Success, Error
  const [statusText, setStatusText] = useState('Pronto');
  const [showDashboard, setShowDashboard] = useState(false);
  const [activeTab, setActiveTab] = useState('settings');

  // Toasts
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [toastExiting, setToastExiting] = useState(false);

  // Confirmação inline para limpar histórico
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // ─── Hooks customizados ──────────────────────────────────
  const { isRecording, startRecording: startAudioRecording, stopRecording: stopAudioRecording } = useAudioRecorder();
  const settings = useSettings();
  const { historyItems, addToHistory, clearHistory: doClearHistory } = useHistory();

  // ─── Refs ────────────────────────────────────────────────
  const statusRef = useRef(status);
  const modeRef = useRef(settings.mode);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { modeRef.current = settings.mode; }, [settings.mode]);

  // Refs para evitar stale closure no processAudio
  const providerRef = useRef(settings.provider);
  const getActiveApiKeyRef = useRef(settings.getActiveApiKey);
  useEffect(() => { providerRef.current = settings.provider; }, [settings.provider]);
  useEffect(() => { getActiveApiKeyRef.current = settings.getActiveApiKey; }, [settings.getActiveApiKey]);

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

  const handleToggleRecord = () => {
    if (status === 'Recording') {
      handleStopRecording();
    } else {
      handleStartRecording();
    }
  };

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

        // Usa refs para pegar valores ATUAIS (evita stale closure)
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

  // ─── Tratamento de erro (sem alert bloqueante) ───────────
  const handleError = (msg) => {
    console.error('API Error:', msg);
    setStatus('Error');
    setStatusText(msg.length > 18 ? msg.slice(0, 15) + '...' : msg);

    // Toast não-bloqueante em vez de alert()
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

    if (window.api && window.api.resizeWindow) {
      if (nextState) {
        window.api.resizeWindow(WINDOW_WIDTH, WINDOW_EXPANDED_HEIGHT);
      } else {
        window.api.resizeWindow(WINDOW_WIDTH, WINDOW_COLLAPSED_HEIGHT);
      }
    }
  };

  // ─── Toast com animação de saída ─────────────────────────
  const triggerToast = (msg, isError = false) => {
    setToastMessage(msg);
    setToastExiting(false);
    setShowToast(true);
    setTimeout(() => {
      setToastExiting(true);
      setTimeout(() => setShowToast(false), 300); // duração do fade-out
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



  // ─── Render ──────────────────────────────────────────────
  return (
    <div className="main-layout">
      {/* Cápsula Flutuante — sempre expandida, clique para interagir */}
      <div className="capsule-container expanded">
        <button
          className={`record-btn interactive-element ${status === 'Recording' ? 'recording' : ''} ${status === 'Processing' ? 'processing' : ''}`}
          onClick={handleToggleRecord}
          title="Gravar (Ctrl+Win+Espaço / Ctrl+Alt+D)"
        >
          {status === 'Recording' ? (
            <div className="sound-wave interactive-element">
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
            </div>
          ) : status === 'Processing' ? (
            <div className="spinner interactive-element"></div>
          ) : (
            <svg className="record-icon" viewBox="0 0 24 24">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 14H5c0 3.41 2.72 6.23 6 6.72V24h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/>
            </svg>
          )}
        </button>

        <div className={`status-text ${status === 'Recording' ? 'recording' : ''} ${status === 'Processing' ? 'processing' : ''}`}>
          {statusText}
        </div>

        <select
          className="mode-selector interactive-element"
          value={settings.mode}
          onChange={(e) => settings.setMode(e.target.value)}
        >
          <option value="general">Geral</option>
          <option value="professional">E-mail</option>
          <option value="casual">WhatsApp</option>
          <option value="programming">Programação</option>
          <option value="prompt">Prompt IA</option>
        </select>

        <button
          className={`settings-btn interactive-element ${showDashboard ? 'active-dash' : ''}`}
          onClick={toggleDashboard}
          title="Ver Histórico / Configurações"
        >
          <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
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
            {/* Tab: Configurações */}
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

            {/* Tab: Histórico */}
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

            {/* Tab: Temas */}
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

      {/* Toast com animação de entrada E saída */}
      {showToast && (
        <div className={`toast ${toastExiting ? 'toast-exit' : ''}`}>
          {toastMessage}
        </div>
      )}
    </div>
  );
}
