import { useState, useEffect, useCallback } from 'react';

// Chaves do localStorage
const STORAGE_KEYS = {
  PROVIDER: 'dictaflow_provider',
  GEMINI_KEY: 'dictaflow_gemini_key',
  OPENAI_KEY: 'dictaflow_openai_key',
  GROQ_KEY: 'dictaflow_groq_key',
  DEFAULT_MODE: 'dictaflow_default_mode',
  THEME: 'dictaflow_theme',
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
  },
};

/**
 * Hook customizado para gerenciar configurações do app.
 * Carrega/salva do localStorage e aplica temas via CSS variables.
 */
export default function useSettings() {
  const [provider, setProvider] = useState('gemini');
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [groqKey, setGroqKey] = useState('');
  const [mode, setMode] = useState('general');
  const [theme, setTheme] = useState('neon-purple');

  // Carrega configurações no mount
  useEffect(() => {
    setProvider(localStorage.getItem(STORAGE_KEYS.PROVIDER) || 'gemini');
    setGeminiKey(localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '');
    setOpenaiKey(localStorage.getItem(STORAGE_KEYS.OPENAI_KEY) || '');
    setGroqKey(localStorage.getItem(STORAGE_KEYS.GROQ_KEY) || '');
    setMode(localStorage.getItem(STORAGE_KEYS.DEFAULT_MODE) || 'general');

    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'neon-purple';
    applyTheme(savedTheme);
  }, []);

  const applyTheme = useCallback((themeName) => {
    setTheme(themeName);
    localStorage.setItem(STORAGE_KEYS.THEME, themeName);

    const config = THEME_CONFIG[themeName];
    if (config) {
      const root = document.documentElement;
      root.style.setProperty('--accent-color', config.accentColor);
      root.style.setProperty('--accent-gradient', config.accentGradient);
    }
  }, []);

  const setModeAndSave = useCallback((newMode) => {
    setMode(newMode);
    localStorage.setItem(STORAGE_KEYS.DEFAULT_MODE, newMode);
  }, []);

  const saveSettings = useCallback(() => {
    localStorage.setItem(STORAGE_KEYS.PROVIDER, provider);
    localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, geminiKey);
    localStorage.setItem(STORAGE_KEYS.OPENAI_KEY, openaiKey);
    localStorage.setItem(STORAGE_KEYS.GROQ_KEY, groqKey);
    localStorage.setItem(STORAGE_KEYS.DEFAULT_MODE, mode);
  }, [provider, geminiKey, openaiKey, groqKey, mode]);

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
    mode, setMode: setModeAndSave,
    theme, applyTheme,
    saveSettings,
    getActiveApiKey,
  };
}
