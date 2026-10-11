import React, { useState, useEffect, useRef, useCallback } from 'react';
import useAudioRecorder, { MAX_RECORDING_MS, blobIsSilence } from '../hooks/useAudioRecorder';
import useSettings, { parseVocabulary } from '../hooks/useSettings';
import useHistory from '../hooks/useHistory';
import HistoryPane from './HistoryPane';
import MODELS from '../models.json';
import { MicIcon, CheckIcon, AlertIcon, MoreIcon, CloseIcon, CycleIcon, EyeIcon, EyeOffIcon, KeyIcon } from './Icons';

// ─── Constantes ──────────────────────────────────────────────
const HUD_WIDTH = 320;
const HUD_HEIGHT = 56;
const PANEL_HEIGHT = 486;

const CLOCK_TICK_MS = 200;

const SUCCESS_RESET_DELAY_MS = 1200;
const ERROR_RESET_DELAY_MS = 3500;
const TOAST_DURATION_MS = 2200;
const UNDO_TOAST_DURATION_MS = 5000;
const TOAST_EXIT_MS = 220;
const AUTO_HIDE_DELAY_MS = 500;
const WARN_REMAINING_MS = 20000;
const PANEL_LEAVE_CLOSE_MS = 700;

const MODES = [
  { id: 'general', label: 'Geral' },
  { id: 'professional', label: 'E-mail' },
  { id: 'casual', label: 'WhatsApp' },
  { id: 'programming', label: 'Código' },
  { id: 'prompt', label: 'Prompt' }
];

// Modelo exibido = primário de cada lista em src/models.json (a mesma que src/ai.js usa).
const PROVIDERS = [
  { id: 'gemini', label: 'Gemini', model: MODELS.gemini[0], placeholder: 'AIzaSy…', keyUrl: 'aistudio.google.com/apikey' },
  { id: 'openai', label: 'OpenAI', model: `${MODELS.openai.whisper[0]} + ${MODELS.openai.text[0]}`, placeholder: 'sk-proj-…', keyUrl: 'platform.openai.com/api-keys' },
  { id: 'groq', label: 'Groq', model: `${MODELS.groq.whisper[0]} + ${MODELS.groq.text[0]}`, placeholder: 'gsk_…', keyUrl: 'console.groq.com/keys' }
];

const THEMES = [
  { id: 'neon-purple', label: 'Violeta', className: 'swatch-purple' },
  { id: 'cyber-green', label: 'Esmeralda', className: 'swatch-green' },
  { id: 'ocean-blue', label: 'Oceano', className: 'swatch-blue' },
  { id: 'monochrome', label: 'Mono', className: 'swatch-mono' }
];

const TABS = [['ia', 'IA'], ['history', 'Histórico'], ['theme', 'Tema']];

const modeLabel = (id) => (MODES.find((m) => m.id === id) || MODES[0]).label;

function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Relógio da gravação. Escreve direto no DOM (textContent/classe/--progress)
 * em vez de virar estado React: a aplicação inteira deixa de re-renderizar
 * 5x por segundo enquanto o usuário fala.
 */
function RecordTimer({ startedAtRef, railElRef }) {
  const wrapRef = useRef(null);
  const timeRef = useRef(null);

  useEffect(() => {
    const startedAt = startedAtRef.current || Date.now();
    const wrap = wrapRef.current;
    const time = timeRef.current;
    const rail = railElRef.current;

    const tick = () => {
      const elapsed = Date.now() - startedAt;
      if (time) time.textContent = formatClock(elapsed);
      if (wrap) wrap.classList.toggle('warn', MAX_RECORDING_MS - elapsed < WARN_REMAINING_MS);
      if (rail) rail.style.setProperty('--progress', String(Math.min(1, elapsed / MAX_RECORDING_MS)));
    };
    tick();
    const id = setInterval(tick, CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, [startedAtRef, railElRef]);

  return (
    <span className="clock" ref={wrapRef}>
      <span ref={timeRef}>00:00</span> · <kbd>Esc</kbd> descarta
    </span>
  );
}

const Keys = ({ keys }) => keys.split('+').map((k) => <kbd key={k}>{k}</kbd>);

export default function DictaApp() {
  // ─── Estados ─────────────────────────────────────────────
  const [status, setStatus] = useState('Idle'); // Idle | Recording | Processing | Success | Error
  const [statusText, setStatusText] = useState('Pronto');
  const [showPanel, setShowPanel] = useState(false);
  const [activeTab, setActiveTab] = useState('ia');
  const [showKey, setShowKey] = useState(false);

  const [toast, setToast] = useState(null); // { message, isError, exiting, action? }

  // ─── Hooks ───────────────────────────────────────────────
  const { isRecording: micActive, startedAtRef, startRecording, stopRecording, cancelRecording } = useAudioRecorder();
  const settings = useSettings();
  const { historyItems, addToHistory, clearHistory: doClearHistory, restoreHistory } = useHistory();

  // ─── Refs de leitura em callbacks assíncronos ────────────
  const statusRef = useRef(status);
  const panelRef = useRef(showPanel);
  const modeRef = useRef(settings.mode);
  const providerRef = useRef(settings.provider);
  const apiKeyRef = useRef(settings.getActiveApiKey);
  const vocabularyRef = useRef([]);
  const toastRef = useRef(toast);
  const toastTimersRef = useRef([]);
  const resetTimerRef = useRef(null);
  const hideTimerRef = useRef(null);
  const leaveTimerRef = useRef(null);
  const panelElRef = useRef(null);
  const railElRef = useRef(null);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { panelRef.current = showPanel; }, [showPanel]);
  useEffect(() => { modeRef.current = settings.mode; }, [settings.mode]);
  useEffect(() => { providerRef.current = settings.provider; }, [settings.provider]);
  useEffect(() => { apiKeyRef.current = settings.getActiveApiKey; }, [settings.getActiveApiKey]);
  useEffect(() => { vocabularyRef.current = parseVocabulary(settings.vocabularyText); }, [settings.vocabularyText]);
  useEffect(() => { toastRef.current = toast; }, [toast]);

  // Esc só é atalho global enquanto o microfone está de fato aberto.
  // Espelhar o estado do hook cobre também o auto-stop por tempo máximo.
  useEffect(() => { window.api?.setRecordingState(micActive); }, [micActive]);

  // ─── Janela ──────────────────────────────────────────────
  useEffect(() => {
    window.api?.resizeWindow(HUD_WIDTH, showPanel ? PANEL_HEIGHT : HUD_HEIGHT);
    // O HUD é não-focável para não roubar o cursor do campo de destino;
    // o painel precisa de teclado, então liga o foco só enquanto está aberto.
    window.api?.setFocusable(showPanel);
  }, [showPanel]);

  const scheduleHide = useCallback(() => {
    clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!panelRef.current && statusRef.current === 'Idle') window.api?.hideWindow();
    }, AUTO_HIDE_DELAY_MS);
  }, []);

  const resetToIdle = useCallback((delay) => {
    clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      setStatus('Idle');
      setStatusText('Pronto');
      scheduleHide();
    }, delay);
  }, [scheduleHide]);

  // ─── Aviso (toast) ───────────────────────────────────────
  // Com o painel fechado o aviso aparece na 2ª linha do HUD;
  // com o painel aberto ele flutua no pé do painel.
  const triggerToast = useCallback((message, isError = false, action = null) => {
    toastTimersRef.current.forEach(clearTimeout);
    toastTimersRef.current = [];
    setToast({ message, isError, exiting: false, action });
    toastTimersRef.current.push(setTimeout(() => {
      setToast((prev) => (prev ? { ...prev, exiting: true } : prev));
      toastTimersRef.current.push(setTimeout(() => setToast(null), TOAST_EXIT_MS));
    }, action ? UNDO_TOAST_DURATION_MS : TOAST_DURATION_MS));
  }, []);

  const dismissToast = useCallback(() => {
    toastTimersRef.current.forEach(clearTimeout);
    toastTimersRef.current = [];
    setToast(null);
  }, []);

  useEffect(() => () => {
    toastTimersRef.current.forEach(clearTimeout);
    clearTimeout(resetTimerRef.current);
    clearTimeout(hideTimerRef.current);
    clearTimeout(leaveTimerRef.current);
  }, []);

  // ─── Resultado ───────────────────────────────────────────
  const handleError = useCallback((msg) => {
    console.error('DictaFlow:', msg);
    setStatus('Error');
    setStatusText('Falhou');
    triggerToast(msg, true);
    resetToIdle(ERROR_RESET_DELAY_MS);
  }, [triggerToast, resetToIdle]);

  const handleDelivery = useCallback((text) => {
    if (!text || !text.trim()) {
      handleError('Nenhuma fala reconhecida.');
      return;
    }
    setStatus('Success');
    setStatusText('Colado');
    addToHistory(text, modeRef.current);
    window.api?.pasteText(text);
    resetToIdle(SUCCESS_RESET_DELAY_MS);
  }, [addToHistory, handleError, resetToIdle]);

  // ─── Processamento ───────────────────────────────────────
  const processAudio = useCallback(async (audioBlob) => {
    // Silêncio? Nem vira "Processando": nada sai do computador.
    if (await blobIsSilence(audioBlob)) {
      handleError('Não identifiquei sua voz.');
      return;
    }

    setStatus('Processing');
    setStatusText('Processando');

    const audioType = audioBlob.type || 'audio/webm';
    const reader = new FileReader();
    reader.onerror = () => handleError('Falha ao ler o áudio gravado.');
    reader.onloadend = async () => {
      try {
        const response = await window.api.callAiApi({
          provider: providerRef.current,
          apiKey: apiKeyRef.current(),
          mode: modeRef.current,
          base64Audio: String(reader.result).split(',')[1],
          audioType,
          vocabulary: vocabularyRef.current
        });
        if (response.success) handleDelivery(response.text);
        else handleError(response.error || 'Erro desconhecido.');
      } catch (err) {
        handleError(err.message);
      }
    };
    reader.readAsDataURL(audioBlob);
  }, [handleDelivery, handleError]);

  // ─── Gravação ────────────────────────────────────────────
  const beginRecording = useCallback(async () => {
    clearTimeout(resetTimerRef.current);
    clearTimeout(hideTimerRef.current);

    if (!apiKeyRef.current()) {
      // O cartão "Falta só a chave" no topo da aba IA já explica o que fazer.
      setShowPanel(true);
      setActiveTab('ia');
      return;
    }

    const started = await startRecording(processAudio);
    if (started) {
      setStatus('Recording');
      setStatusText('Ouvindo');
    } else {
      handleError('Microfone indisponível.');
    }
  }, [startRecording, processAudio, handleError]);

  const endRecording = stopRecording;

  const abortRecording = useCallback(() => {
    cancelRecording();
    setStatus('Idle');
    setStatusText('Pronto');
    triggerToast('Gravação descartada.');
    scheduleHide();
  }, [cancelRecording, triggerToast, scheduleHide]);

  const toggleRecording = useCallback(() => {
    if (statusRef.current === 'Recording') endRecording();
    else if (statusRef.current !== 'Processing') beginRecording();
  }, [beginRecording, endRecording]);

  // ─── Atalhos globais ─────────────────────────────────────
  useEffect(() => {
    const unsubs = [
      window.api?.onToggleRecord(() => toggleRecording()),
      window.api?.onCancelRecord(() => {
        if (statusRef.current === 'Recording') abortRecording();
      }),
      window.api?.onTogglePanel(() => setShowPanel((prev) => !prev))
    ];
    return () => unsubs.forEach((fn) => fn && fn());
  }, [toggleRecording, abortRecording]);

  // ─── Ações do painel ─────────────────────────────────────
  const nextMode = MODES[(MODES.findIndex((m) => m.id === settings.mode) + 1) % MODES.length];
  const cycleMode = useCallback(() => settings.setMode(nextMode.id), [settings, nextMode]);

  const closePanel = useCallback(() => {
    clearTimeout(leaveTimerRef.current);
    setShowPanel(false);
    setShowKey(false);
    scheduleHide();
  }, [scheduleHide]);

  // Painel fecha sozinho quando o mouse sai da janela, a menos que
  // haja um campo em edição ou um "Desfazer" ainda na tela.
  const handleMouseLeave = () => {
    if (!panelRef.current) return;
    clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = setTimeout(() => {
      const editing = panelElRef.current?.contains(document.activeElement)
        && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
      if (panelRef.current && !editing && !toastRef.current?.action) closePanel();
    }, PANEL_LEAVE_CLOSE_MS);
  };
  const handleMouseEnter = () => clearTimeout(leaveTimerRef.current);

  // Estáveis de propósito: são props do HistoryPane memoizado — se mudarem
  // de identidade a cada render, cada tecla digitada re-renderiza as 50 cartas.
  const copyToClipboard = useCallback((text) => {
    navigator.clipboard.writeText(text);
  }, []);

  const pasteHistoryItem = useCallback((text) => {
    window.api?.pasteText(text);
    triggerToast('Colado no cursor.');
  }, [triggerToast]);

  const handleClearHistory = useCallback(() => {
    const previous = historyItems;
    doClearHistory();
    triggerToast('Histórico limpo.', false, {
      label: 'Desfazer',
      run: () => { restoreHistory(previous); dismissToast(); }
    });
  }, [historyItems, doClearHistory, restoreHistory, triggerToast, dismissToast]);

  const onTabKeyDown = (e) => {
    const i = TABS.findIndex(([id]) => id === activeTab);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const [id] = TABS[(i + step + TABS.length) % TABS.length];
    setActiveTab(id);
    e.currentTarget.parentElement.querySelector(`[data-tab="${id}"]`)?.focus();
  };

  // ─── Derivados de render ─────────────────────────────────
  const isRecording = status === 'Recording';
  const isProcessing = status === 'Processing';
  const activeProvider = PROVIDERS.find((p) => p.id === settings.provider) || PROVIDERS[0];
  const providerKey = {
    gemini: settings.geminiKey,
    openai: settings.openaiKey,
    groq: settings.groqKey
  }[settings.provider];
  const setProviderKey = {
    gemini: settings.setGeminiKey,
    openai: settings.setOpenaiKey,
    groq: settings.setGroqKey
  }[settings.provider];
  const hasKey = Boolean(providerKey && providerKey.trim());
  const vocabularyCount = parseVocabulary(settings.vocabularyText).length;
  const hudMessage = toast && !showPanel ? toast : null;

  const recordIcon = isRecording
    ? <span className="wave"><i /><i /><i /><i /><i /></span>
    : isProcessing ? <span className="spinner" />
    : status === 'Success' ? <CheckIcon size={18} />
    : status === 'Error' ? <AlertIcon size={18} />
    : <MicIcon size={18} />;

  let hint;
  if (isRecording) {
    hint = <RecordTimer startedAtRef={startedAtRef} railElRef={railElRef} />;
  } else if (hudMessage) {
    hint = <span className={hudMessage.isError ? 'hint-error' : ''} title={hudMessage.message}>{hudMessage.message}</span>;
  } else if (status === 'Success') {
    hint = `No cursor · ${modeLabel(settings.mode)}`;
  } else if (isProcessing) {
    hint = `${activeProvider.label} · ${modeLabel(settings.mode)}`;
  } else if (!hasKey) {
    hint = <span className="hint-warn">Falta a chave de API</span>;
  } else {
    hint = <><Keys keys="Ctrl+Alt+D" /> · {activeProvider.label}</>;
  }

  return (
    <div className="app" onMouseLeave={handleMouseLeave} onMouseEnter={handleMouseEnter}>
      {/* ─── HUD ─────────────────────────────────────────── */}
      <div className={`hud state-${status.toLowerCase()}`}>
        <button
          className="hud-record interactive"
          onClick={toggleRecording}
          disabled={isProcessing}
          aria-label={isRecording ? 'Parar e transcrever' : 'Gravar'}
          title={isRecording ? 'Parar e transcrever (Ctrl+Alt+D) · Esc descarta' : 'Gravar (Ctrl+Alt+D)'}
        >
          <span className="hud-record-icon" key={status}>{recordIcon}</span>
        </button>

        <div className="hud-status" aria-live="polite">
          <span className="hud-label" key={statusText}>{statusText}</span>
          <span className="hud-hint">{hint}</span>
        </div>

        <button
          className="hud-mode interactive"
          onClick={cycleMode}
          aria-label={`Modo ${modeLabel(settings.mode)}. Trocar para ${nextMode.label}`}
          title={`Modo ${modeLabel(settings.mode)} · clique para ${nextMode.label}`}
        >
          <span className="hud-mode-label" key={settings.mode}>{modeLabel(settings.mode)}</span>
          <CycleIcon size={11} />
        </button>

        <button
          className={`hud-gear interactive ${showPanel ? 'on' : ''}`}
          onClick={() => (showPanel ? closePanel() : setShowPanel(true))}
          aria-label={showPanel ? 'Fechar painel' : 'Abrir painel'}
          aria-expanded={showPanel}
          title="Painel (Ctrl+Alt+P)"
        >
          <MoreIcon size={15} />
        </button>

        <span
          className="hud-rail"
          ref={railElRef}
          style={{ '--progress': isRecording ? 0 : 1 }}
          aria-hidden="true"
        />
      </div>

      {/* ─── Painel ──────────────────────────────────────── */}
      {showPanel && (
        <div
          className="panel interactive"
          ref={panelElRef}
          onKeyDown={(e) => { if (e.key === 'Escape') closePanel(); }}
        >
          <div className="tabs" role="tablist" aria-label="Painel">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                data-tab={id}
                role="tab"
                aria-selected={activeTab === id}
                tabIndex={activeTab === id ? 0 : -1}
                className={`tab ${activeTab === id ? 'on' : ''}`}
                onClick={() => setActiveTab(id)}
                onKeyDown={onTabKeyDown}
              >
                {label}
                {id === 'history' && historyItems.length > 0 && <span className="tab-count">{historyItems.length}</span>}
              </button>
            ))}
            <button className="icon-btn tab-close" onClick={closePanel} aria-label="Fechar painel" title="Fechar (Esc)">
              <CloseIcon size={14} />
            </button>
          </div>

          <div className="panel-body" role="tabpanel">
            {activeTab === 'ia' && (
              <div className="pane">
                {!hasKey && (
                  <div className="onboard">
                    <div className="onboard-icon"><KeyIcon size={16} /></div>
                    <div>
                      <p className="onboard-title">Falta só a chave</p>
                      <ol className="onboard-steps">
                        <li>Escolha o provedor abaixo.</li>
                        <li>Crie a chave em <span className="url">{activeProvider.keyUrl}</span> e cole no campo.</li>
                        <li>Aperte <Keys keys="Ctrl+Alt+D" /> e fale.</li>
                      </ol>
                    </div>
                  </div>
                )}

                <section className="group">
                  <span className="field-label" id="lbl-provider">Provedor</span>
                  <div className="segmented" role="radiogroup" aria-labelledby="lbl-provider">
                    {PROVIDERS.map((p) => (
                      <button
                        key={p.id}
                        role="radio"
                        aria-checked={settings.provider === p.id}
                        className={`segment ${settings.provider === p.id ? 'on' : ''}`}
                        onClick={() => settings.setProvider(p.id)}
                      >
                        <span className="segment-name">{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <span className="field-help model-line">Modelo: <span>{activeProvider.model}</span></span>
                </section>

                <section className="group">
                  <div className="field-row">
                    <label className="field-label" htmlFor="api-key">Chave {activeProvider.label}</label>
                    <span className={`key-state ${hasKey ? 'ok' : ''}`}>{hasKey ? 'Salva' : 'Vazia'}</span>
                  </div>
                  <div className="input-wrap">
                    <input
                      id="api-key"
                      type={showKey ? 'text' : 'password'}
                      className="field-input"
                      placeholder={activeProvider.placeholder}
                      value={providerKey}
                      onChange={(e) => setProviderKey(e.target.value.trim())}
                      spellCheck={false}
                      autoComplete="off"
                    />
                    <button
                      className="icon-btn input-addon"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label={showKey ? 'Esconder chave' : 'Mostrar chave'}
                      title={showKey ? 'Esconder chave' : 'Mostrar chave'}
                    >
                      {showKey ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                    </button>
                  </div>
                </section>

                <section className="group">
                  <span className="field-label" id="lbl-mode">Modo</span>
                  <div className="chip-row" role="radiogroup" aria-labelledby="lbl-mode">
                    {MODES.map((m) => (
                      <button
                        key={m.id}
                        role="radio"
                        aria-checked={settings.mode === m.id}
                        className={`chip ${settings.mode === m.id ? 'on' : ''}`}
                        onClick={() => settings.setMode(m.id)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="group">
                  <div className="field-row">
                    <label className="field-label" htmlFor="vocabulary">Vocabulário</label>
                    <span className="field-meta">
                      {vocabularyCount ? `${vocabularyCount} termo${vocabularyCount === 1 ? '' : 's'}` : 'opcional'}
                    </span>
                  </div>
                  <textarea
                    id="vocabulary"
                    className="field-input field-textarea"
                    rows={2}
                    placeholder="Só nomes e siglas seus. Ex.: nome do cliente, CNPJ"
                    value={settings.vocabularyText}
                    onChange={(e) => settings.setVocabularyText(e.target.value)}
                    spellCheck={false}
                  />
                  <span className="field-help">Termos de tecnologia (Claude, Supabase, deploy…) já vêm prontos.</span>
                </section>

                <dl className="shortcuts">
                  <div><dt><Keys keys="Ctrl+Alt+D" /></dt><dd>Gravar / parar</dd></div>
                  <div><dt><kbd>Esc</kbd></dt><dd>Descartar gravação</dd></div>
                  <div><dt><Keys keys="Ctrl+Alt+P" /></dt><dd>Abrir / fechar painel</dd></div>
                </dl>

                <p className="autosave"><CheckIcon size={12} /> Tudo é salvo na hora</p>
              </div>
            )}

            {activeTab === 'history' && (
              <HistoryPane
                items={historyItems}
                modeLabel={modeLabel}
                onCopy={copyToClipboard}
                onPaste={pasteHistoryItem}
                onClear={handleClearHistory}
              />
            )}

            {activeTab === 'theme' && (
              <div className="pane">
                <span className="field-label" id="lbl-theme">Cor de destaque</span>
                <div className="swatch-row" role="radiogroup" aria-labelledby="lbl-theme">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      role="radio"
                      aria-checked={settings.theme === t.id}
                      className={`swatch-item ${settings.theme === t.id ? 'on' : ''}`}
                      onClick={() => settings.applyTheme(t.id)}
                    >
                      <span className={`swatch ${t.className}`} />
                      {t.label}
                    </button>
                  ))}
                </div>
                <p className="field-help">Muda o botão de gravar, as abas e o que estiver selecionado.</p>
              </div>
            )}
          </div>

          {toast && (
            <div
              className={`toast ${toast.isError ? 'toast-error' : ''} ${toast.exiting ? 'toast-out' : ''}`}
              role={toast.isError ? 'alert' : 'status'}
            >
              <span className="toast-msg">{toast.message}</span>
              {toast.action && (
                <button className="toast-action" onClick={toast.action.run}>{toast.action.label}</button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
