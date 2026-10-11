import { useState, useEffect, useCallback } from 'react';

// Chaves do localStorage
const STORAGE_KEYS = {
  PROVIDER: 'dictaflow_provider',
  GEMINI_KEY: 'dictaflow_gemini_key',
  OPENAI_KEY: 'dictaflow_openai_key',
  GROQ_KEY: 'dictaflow_groq_key',
  DEFAULT_MODE: 'dictaflow_default_mode',
  THEME: 'dictaflow_theme',
  VOCABULARY: 'dictaflow_vocabulary',
};

// Configurações de tema
const THEME_CONFIG = {
  'neon-purple': {
    accentColor: '#8b5cf6',
    accentGradient: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
  },
  'cyber-green': {
    accentColor: '#10b981',
    accentGradient: 'linear-gradient(135deg, #10b981, #06b6d4)',
  },
  'ocean-blue': {
    accentColor: '#3b82f6',
    accentGradient: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
  },
  'monochrome': {
    accentColor: '#e5e7eb',
    accentGradient: 'linear-gradient(135deg, #f3f4f6, #9ca3af)',
    onAccent: '#111318', // ícone escuro: branco some no cinza claro
  },
};

/** Estado que se grava sozinho no localStorage a cada mudança. */
function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => localStorage.getItem(key) || fallback);
  useEffect(() => { localStorage.setItem(key, value); }, [key, value]);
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
  const [provider, setProvider] = useStoredState(STORAGE_KEYS.PROVIDER, 'gemini');
  const [geminiKey, setGeminiKey] = useStoredState(STORAGE_KEYS.GEMINI_KEY, '');
  const [openaiKey, setOpenaiKey] = useStoredState(STORAGE_KEYS.OPENAI_KEY, '');
  const [groqKey, setGroqKey] = useStoredState(STORAGE_KEYS.GROQ_KEY, '');
  const [mode, setMode] = useStoredState(STORAGE_KEYS.DEFAULT_MODE, 'general');
  const [theme, applyTheme] = useStoredState(STORAGE_KEYS.THEME, 'neon-purple');
  const [vocabularyText, setVocabularyText] = useStoredState(STORAGE_KEYS.VOCABULARY, '');

  useEffect(() => {
    const config = THEME_CONFIG[theme];
    if (!config) return;
    const root = document.documentElement;
    root.style.setProperty('--accent-color', config.accentColor);
    root.style.setProperty('--accent-gradient', config.accentGradient);
    root.style.setProperty('--on-accent', config.onAccent || '#fff');
  }, [theme]);

  /**
   * Retorna a API key ativa baseada no provider selecionado.
   * Usa o state React (não lê localStorage diretamente).
   */
  const getActiveApiKey = useCallback(() => {
    switch (provider) {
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
    theme, applyTheme,
    vocabularyText, setVocabularyText,
    getActiveApiKey,
  };
}
