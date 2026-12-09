import { useState, useRef, useEffect, useCallback } from 'react';

const AUDIO_CHUNK_INTERVAL_MS = 250;

/**
 * Fala humana não precisa de estéreo nem de 48 kHz. Mono + 16 kHz + Opus a
 * 16 kbps derruba o payload em ~8x sem perda de acurácia de transcrição,
 * o que corta upload, latência e o custo de bytes enviados ao provedor.
 */
const AUDIO_CONSTRAINTS = {
  audio: {
    channelCount: 1,
    sampleRate: 16000,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  }
};
const AUDIO_BITS_PER_SECOND = 16000;
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm'];

/** Teto de segurança: áudio é cobrado por duração; gravação esquecida não vira fatura. */
export const MAX_RECORDING_MS = 120000;

// ─── Detecção de silêncio (local, antes de gastar API) ────────
// Fala de verdade fica bem acima disso mesmo falando baixo: com
// echoCancellation/noiseSuppression/AGC ligados, o ruído de fundo sobrevivente
// raramente passa de RMS ~0.002 / pico ~0.02. Cortar pelos DOIS critérios
// evita mandar pra API (e cobrar) um áudio sem voz nenhuma.
const SILENCE_RMS = 0.004;
const SILENCE_PEAK = 0.03;

/**
 * Analisa o blob gravado e diz se não há voz (só silêncio/ruído de fundo).
 * Se a análise não for possível (codec/decode), devolve false: nesse caso
 * preferimos gastar a chamada a descartar um ditado real.
 */
export async function blobIsSilence(blob) {
  if (!blob || blob.size === 0) return true;
  if (typeof OfflineAudioContext === 'undefined') return false;

  // Offline só decodifica: não abre o dispositivo de saída de áudio a cada
  // ditado (AudioContext abria, e isso atrasava o "Processando").
  const ctx = new OfflineAudioContext(1, 1, 48000);
  try {
    const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    let peak = 0;
    let sumSq = 0;
    let count = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const samples = buffer.getChannelData(ch);
      for (let i = 0; i < samples.length; i++) {
        const v = samples[i];
        const abs = v < 0 ? -v : v;
        if (abs > peak) peak = abs;
        sumSq += v * v;
        count++;
      }
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    return rms < SILENCE_RMS && peak < SILENCE_PEAK;
  } catch {
    return false;
  }
}

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

/**
 * Hook de gravação. Além de start/stop, expõe cancel (descarta o áudio sem
 * chamar a API) e startedAtRef (base do relógio — o componente de UI lê o
 * ref e anima direto no DOM, sem re-render da aplicação a cada tique).
 */
export default function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const streamRef = useRef(null);
  const onStopCallbackRef = useRef(null);
  const cancelledRef = useRef(false);
  const autoStopRef = useRef(null);
  const startedAtRef = useRef(0);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null); // nível ao vivo para a onda da pílula

  const clearTimers = useCallback(() => {
    if (autoStopRef.current) { clearTimeout(autoStopRef.current); autoStopRef.current = null; }
  }, []);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    analyserRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  // Cleanup no desmonte — libera tracks do MediaStream e timers
  useEffect(() => {
    return () => {
      clearTimers();
      releaseStream();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch (e) { /* ignore */ }
      }
    };
  }, [clearTimers, releaseStream]);

  const stopRecording = useCallback(() => {
    clearTimers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, [clearTimers]);

  /** Aborta: para o recorder, mas marca para não entregar o áudio. */
  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    stopRecording();
  }, [stopRecording]);

  const startRecording = useCallback(async (onAudioReady) => {
    try {
      audioChunksRef.current = [];
      onStopCallbackRef.current = onAudioReady;
      cancelledRef.current = false;

      const stream = await navigator.mediaDevices.getUserMedia(AUDIO_CONSTRAINTS);
      streamRef.current = stream;

      // Só lê o microfone para desenhar a onda; nada vai para o alto-falante.
      // Se falhar, a gravação segue igual (a onda fica parada).
      try {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      } catch (e) {
        console.warn('Onda ao vivo indisponível:', e);
      }

      const mimeType = pickMimeType();
      const mediaRecorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: AUDIO_BITS_PER_SECOND
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm'
        });
        audioChunksRef.current = [];
        releaseStream();
        clearTimers();

        if (cancelledRef.current) {
          cancelledRef.current = false;
          return;
        }
        if (onStopCallbackRef.current) onStopCallbackRef.current(audioBlob);
      };

      mediaRecorder.start(AUDIO_CHUNK_INTERVAL_MS);
      startedAtRef.current = Date.now();
      setIsRecording(true);

      autoStopRef.current = setTimeout(() => stopRecording(), MAX_RECORDING_MS);

      return true;
    } catch (err) {
      console.error('Erro ao iniciar gravação:', err);
      clearTimers();
      releaseStream();
      setIsRecording(false);
      return false;
    }
  }, [clearTimers, releaseStream, stopRecording]);

  return { isRecording, startedAtRef, analyserRef, startRecording, stopRecording, cancelRecording };
}
