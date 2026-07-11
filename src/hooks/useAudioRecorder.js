import { useState, useRef, useEffect, useCallback } from 'react';

// Constantes de configuração
const AUDIO_CHUNK_INTERVAL_MS = 250;

/**
 * Hook customizado para gerenciar gravação de áudio.
 * Controla o ciclo de vida do MediaRecorder e garante cleanup
 * de recursos (MediaStream tracks) no desmonte.
 */
export default function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const streamRef = useRef(null);
  const onStopCallbackRef = useRef(null);

  // Cleanup ao desmontar — libera tracks do MediaStream
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch (e) { /* ignore */ }
      }
    };
  }, []);

  const startRecording = useCallback(async (onAudioReady) => {
    try {
      audioChunksRef.current = [];
      onStopCallbackRef.current = onAudioReady;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm'
        });
        // Libera tracks do stream
        stream.getTracks().forEach(track => track.stop());
        streamRef.current = null;

        if (onStopCallbackRef.current) {
          onStopCallbackRef.current(audioBlob);
        }
      };

      mediaRecorder.start(AUDIO_CHUNK_INTERVAL_MS);
      setIsRecording(true);
      return true;
    } catch (err) {
      console.error('Erro ao iniciar gravação:', err);
      setIsRecording(false);
      return false;
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  return { isRecording, startRecording, stopRecording };
}
