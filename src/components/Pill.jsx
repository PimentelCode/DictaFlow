import React, { useState, useEffect, useRef, useCallback } from 'react';
import useAudioRecorder, { MAX_RECORDING_MS, blobIsSilence } from '../hooks/useAudioRecorder';
import useSettings, { parseVocabulary } from '../hooks/useSettings';
import useHistory from '../hooks/useHistory';
import { modeLabel, providerOf } from '../catalog';
import { CloseIcon, StopIcon, CheckIcon, AlertIcon } from './Icons';

// Perfil da onda: as barras do meio sobem mais, como no logo.
const BAR_SHAPE = [0.42, 0.58, 0.76, 0.9, 1, 0.9, 0.76, 0.58, 0.42];
const REST_SCALE = 0.14;
const SUCCESS_SHOW_MS = 900;
const ERROR_SHOW_MS = 3800;
const NOTICE_SHOW_MS = 1600;
const WARN_REMAINING_MS = 20000;
// Ditado esperando o motor local subir: dizer o porquê em vez de "Transcrevendo…" parado.
const ENGINE_TIPS = {
  baixando: 'Baixando o modelo de voz (só desta vez)…',
  carregando: 'Ligando o motor local…'
};

function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const Bars = ({ className = '' }) => (
  <span className={`bars ${className}`} aria-hidden="true">
    {BAR_SHAPE.map((_, i) => <i key={i} style={{ '--i': i }} />)}
  </span>
);

/**
 * Onda ao vivo: lê o nível do microfone a cada quadro e escreve direto no DOM
 * (transform das barras, relógio, aviso de tempo) sem re-render do React.
 */
function LiveBars({ analyserRef, startedAtRef, clockRef, stageRef }) {
  const wrapRef = useRef(null);

  useEffect(() => {
    const bars = Array.from(wrapRef.current.children);
    const data = new Uint8Array(256);
    let level = 0;
    let frame;

    const tick = (t) => {
      const analyser = analyserRef.current;
      let rms = 0;
      if (analyser) {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < analyser.fftSize; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        rms = Math.sqrt(sum / analyser.fftSize);
      }
      // Sobe rápido, desce devagar: acompanha a fala sem tremer.
      const target = Math.min(1, rms * 6);
      level += (target - level) * (target > level ? 0.45 : 0.1);
      bars.forEach((bar, i) => {
        const wobble = 0.8 + 0.2 * Math.sin(t / 130 + i * 1.7);
        bar.style.transform = `scaleY(${Math.max(REST_SCALE, level * BAR_SHAPE[i] * wobble)})`;
      });

      const elapsed = Date.now() - startedAtRef.current;
      if (clockRef.current) clockRef.current.textContent = formatClock(elapsed);
      stageRef.current?.classList.toggle('warn', MAX_RECORDING_MS - elapsed < WARN_REMAINING_MS);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      stageRef.current?.classList.remove('warn');
    };
  }, [analyserRef, startedAtRef, clockRef, stageRef]);

  return (
    <span className="bars live" ref={wrapRef} aria-hidden="true">
      {BAR_SHAPE.map((_, i) => <i key={i} />)}
    </span>
  );
}

/** A barrinha flutuante: grava, transcreve e cola no cursor. */
export default function Pill() {
  const [status, setStatus] = useState('Idle'); // Idle | Recording | Processing | Success | Error
  const [message, setMessage] = useState(null);
  const [hover, setHover] = useState(false);
  const [engine, setEngine] = useState(null);

  const { isRecording: micActive, startedAtRef, analyserRef, startRecording, stopRecording, cancelRecording } = useAudioRecorder();
  const settings = useSettings();
  const { addToHistory } = useHistory();

  // Lidos dentro de callbacks assíncronos: refs, não closures velhas.
  const statusRef = useRef(status);
  const modeRef = useRef(settings.mode);
  const providerRef = useRef(settings.provider);
  const apiKeyRef = useRef(settings.getActiveApiKey);
  const vocabularyRef = useRef([]);
  const resetTimerRef = useRef(null);
  const stageRef = useRef(null);
  const clockRef = useRef(null);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { modeRef.current = settings.mode; }, [settings.mode]);
  useEffect(() => { providerRef.current = settings.provider; }, [settings.provider]);
  useEffect(() => { apiKeyRef.current = settings.getActiveApiKey; }, [settings.getActiveApiKey]);
  useEffect(() => { vocabularyRef.current = parseVocabulary(settings.vocabularyText); }, [settings.vocabularyText]);
  // Carrega o Whisper local já ao escolher "Local": o 1º ditado não espera o modelo subir.
  useEffect(() => { if (settings.provider === 'local') window.api?.warmLocal(); }, [settings.provider]);
  useEffect(() => window.api?.onEngineState(setEngine), []);
  // Esc só é atalho global enquanto o microfone está aberto (cobre o auto-stop por tempo).
  useEffect(() => { window.api?.setRecordingState(micActive); }, [micActive]);
  useEffect(() => () => clearTimeout(resetTimerRef.current), []);

  // A área transparente da janela deixa o clique passar para o app de baixo.
  useEffect(() => { window.api?.setIgnoreMouseEvents(true, { forward: true }); }, []);
  const onEnter = () => { window.api?.setIgnoreMouseEvents(false); setHover(true); };
  const onLeave = () => { window.api?.setIgnoreMouseEvents(true, { forward: true }); setHover(false); };

  /** Mostra um estado por um tempo e volta ao repouso. */
  const settle = useCallback((next, msg, delay) => {
    clearTimeout(resetTimerRef.current);
    setStatus(next);
    setMessage(msg);
    resetTimerRef.current = setTimeout(() => { setStatus('Idle'); setMessage(null); }, delay);
  }, []);

  const handleError = useCallback((msg) => {
    console.error('DictaFlow:', msg);
    settle('Error', msg, ERROR_SHOW_MS);
  }, [settle]);

  const handleDelivery = useCallback((text) => {
    if (!text || !text.trim()) {
      handleError('Nenhuma fala reconhecida.');
      return;
    }
    addToHistory(text, modeRef.current);
    window.api?.pasteText(text);
    settle('Success', null, SUCCESS_SHOW_MS);
  }, [addToHistory, handleError, settle]);

  const processAudio = useCallback(async (audioBlob) => {
    // Silêncio? Nem vira "Transcrevendo": nada sai do computador.
    if (await blobIsSilence(audioBlob)) {
      handleError('Não identifiquei sua voz.');
      return;
    }

    setStatus('Processing');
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

  const beginRecording = useCallback(async () => {
    clearTimeout(resetTimerRef.current);
    setMessage(null);

    if (!apiKeyRef.current()) {
      window.api?.openHub('settings');
      handleError(`Falta a chave do ${providerOf(providerRef.current).label}. Cole em Configurações.`);
      return;
    }

    if (await startRecording(processAudio)) setStatus('Recording');
    else handleError('Microfone indisponível.');
  }, [startRecording, processAudio, handleError]);

  const abortRecording = useCallback(() => {
    cancelRecording();
    settle('Idle', 'Gravação descartada.', NOTICE_SHOW_MS);
  }, [cancelRecording, settle]);

  const toggleRecording = useCallback(() => {
    if (statusRef.current === 'Recording') stopRecording();
    else if (statusRef.current !== 'Processing') beginRecording();
  }, [beginRecording, stopRecording]);

  // ─── Atalhos globais (vêm do processo principal) ─────────
  useEffect(() => {
    const unsubs = [
      window.api?.onToggleRecord(() => toggleRecording()),
      window.api?.onCancelRecord(() => { if (statusRef.current === 'Recording') abortRecording(); })
    ];
    return () => unsubs.forEach((fn) => fn && fn());
  }, [toggleRecording, abortRecording]);

  // ─── Render ──────────────────────────────────────────────
  const isRecording = status === 'Recording';
  const isProcessing = status === 'Processing';
  const isIdle = status === 'Idle';
  const engineTip = isProcessing && ENGINE_TIPS[engine];

  let tip;
  if (isRecording) tip = <>Gravando <span className="clock" ref={clockRef}>00:00</span> · <kbd>Esc</kbd> descarta</>;
  else if (message) tip = message;
  else if (engineTip) tip = engineTip;
  else if (isProcessing) tip = 'Transcrevendo…';
  else tip = <>Clique ou <kbd>Ctrl</kbd><kbd>Alt</kbd><kbd>D</kbd> para ditar · {modeLabel(settings.mode)}</>;

  let body;
  if (isRecording) {
    body = (
      <>
        <button className="pill-btn" onClick={(e) => { e.stopPropagation(); abortRecording(); }} aria-label="Descartar gravação" title="Descartar (Esc)">
          <CloseIcon size={12} />
        </button>
        <LiveBars analyserRef={analyserRef} startedAtRef={startedAtRef} clockRef={clockRef} stageRef={stageRef} />
        <button className="pill-btn stop" onClick={(e) => { e.stopPropagation(); stopRecording(); }} aria-label="Parar e transcrever" title="Parar e transcrever (Ctrl+Alt+D)">
          <StopIcon size={9} />
        </button>
      </>
    );
  } else if (isProcessing) body = <Bars className="thinking" />;
  else if (status === 'Success') body = <span className="pill-icon"><CheckIcon size={16} /></span>;
  else if (status === 'Error') body = <span className="pill-icon"><AlertIcon size={16} /></span>;
  else body = <Bars />;

  return (
    <div className={`stage state-${status.toLowerCase()}`} ref={stageRef}>
      <div className={`tip ${hover || message || engineTip ? 'show' : ''}`} role="status" aria-live="polite">{tip}</div>
      <div
        className={`pill ${hover || !isIdle ? 'open' : ''}`}
        role={isIdle ? 'button' : undefined}
        aria-label={isIdle ? 'Começar a ditar' : undefined}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        onClick={isIdle ? beginRecording : undefined}
        onContextMenu={(e) => { e.preventDefault(); window.api?.openHub(); }}
      >
        {body}
      </div>
    </div>
  );
}
