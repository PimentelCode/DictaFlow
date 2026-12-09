import { useState, useEffect, useCallback } from 'react';

// Chaves do localStorage
const STORAGE_KEYS = {
  PROVIDER: 'dictaflow_provider',
  GEMINI_KEY: 'dictaflow_gemini_key',
  OPENAI_KEY: 'dictaflow_openai_key',
  GROQ_KEY: 'dictaflow_groq_key',
  DEFAULT_MODE: 'dictaflow_default_mode',
  VOCABULARY: 'dictaflow_vocabulary',
};

/**
 * Estado que se grava sozinho no localStorage a cada mudança. A pílula e a
 * janela principal dividem o mesmo localStorage: o evento 'storage' traz para
 * esta janela o que a outra mudou (valor igual não dispara evento, sem laço).
 */
export function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => localStorage.getItem(key) || fallback);
  useEffect(() => { localStorage.setItem(key, value); }, [key, value]);
  useEffect(() => {
    const onStorage = (e) => { if (e.key === key && e.newValue !== null) setValue(e.newValue); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);
  return [value, setValue];
}

/** Texto livre do campo → lista de termos (vírgula, ponto e vírgula ou linha), sem repetir. */
export function parseVocabulary(raw) {
  const seen = new Set();
  return raw
    .split(/[\n,;]+/)
    .map((term) => term.trim())
    .filter((term) => {
      const key = term.toLowerCase();
      if (!term || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * Configurações do app. Tudo é salvo na hora, sem botão "Salvar":
 * a leitura inicial é síncrona, então o primeiro render já vem certo
 * e a gravação automática nunca sobrescreve o que estava guardado.
 */
export default function useSettings() {
  const [provider, setProvider] = useStoredState(STORAGE_KEYS.PROVIDER, 'local');
  const [geminiKey, setGeminiKey] = useStoredState(STORAGE_KEYS.GEMINI_KEY, '');
  const [openaiKey, setOpenaiKey] = useStoredState(STORAGE_KEYS.OPENAI_KEY, '');
  const [groqKey, setGroqKey] = useStoredState(STORAGE_KEYS.GROQ_KEY, '');
  const [mode, setMode] = useStoredState(STORAGE_KEYS.DEFAULT_MODE, 'general');
  const [vocabularyText, setVocabularyText] = useStoredState(STORAGE_KEYS.VOCABULARY, '');

  /**
   * Retorna a API key ativa baseada no provider selecionado.
   * Usa o state React (não lê localStorage diretamente).
   */
  const getActiveApiKey = useCallback(() => {
    switch (provider) {
      case 'local': return 'local'; // sem chave: valor não vazio libera a gravação
      case 'gemini': return geminiKey;
      case 'openai': return openaiKey;
      case 'groq': return groqKey;
      default: return '';
    }
  }, [provider, geminiKey, openaiKey, groqKey]);

  return {
    provider, setProvider,
    geminiKey, setGeminiKey,
    openaiKey, setOpenaiKey,
    groqKey, setGroqKey,
    mode, setMode,
    vocabularyText, setVocabularyText,
    getActiveApiKey,
  };
}
