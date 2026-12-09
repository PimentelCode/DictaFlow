import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dictaflow_history';
const STATS_KEY = 'dictaflow_stats';
const MAX_HISTORY_ITEMS = 50;

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

const countWords = (text) => text.trim().split(/\s+/).filter(Boolean).length;

/**
 * Histórico de ditados (últimos 50) e totais de sempre (palavras, ditados).
 * Limpar o histórico não zera os totais. A pílula grava; a janela principal
 * recebe a mudança pelo evento 'storage' (mesmo localStorage, outra janela).
 */
export default function useHistory() {
  const [historyItems, setHistoryItems] = useState(() => readJson(STORAGE_KEY, []));
  const [stats, setStats] = useState(() => readJson(STATS_KEY, { words: 0, dictations: 0 }));

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setHistoryItems(readJson(STORAGE_KEY, []));
      if (e.key === STATS_KEY) setStats(readJson(STATS_KEY, { words: 0, dictations: 0 }));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addToHistory = useCallback((text, mode) => {
    const now = new Date();
    const updated = [{
      id: now.getTime(),
      text,
      mode,
      timestamp: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      date: now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
    }, ...readJson(STORAGE_KEY, [])].slice(0, MAX_HISTORY_ITEMS);

    const prev = readJson(STATS_KEY, { words: 0, dictations: 0 });
    const nextStats = { words: prev.words + countWords(text), dictations: prev.dictations + 1 };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      localStorage.setItem(STATS_KEY, JSON.stringify(nextStats));
    } catch (e) {
      console.error('Erro ao salvar no histórico:', e);
    }
    setHistoryItems(updated);
    setStats(nextStats);
  }, []);

  const clearHistory = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, '[]');
    setHistoryItems([]);
  }, []);

  /** Desfaz o "Limpar": regrava a lista que estava antes. */
  const restoreHistory = useCallback((items) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    setHistoryItems(items);
  }, []);

  return { historyItems, stats, addToHistory, clearHistory, restoreHistory };
}
