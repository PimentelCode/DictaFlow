import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dictaflow_history';
const MAX_HISTORY_ITEMS = 50;

/**
 * Hook customizado para gerenciar o histórico de ditados.
 * Salva/carrega do localStorage com limite de itens.
 */
export default function useHistory() {
  const [historyItems, setHistoryItems] = useState([]);

  const loadHistory = useCallback(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || '[]';
      setHistoryItems(JSON.parse(saved));
    } catch (e) {
      console.error('Erro ao carregar histórico:', e);
      setHistoryItems([]);
    }
  }, []);

  // Carrega no mount
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const addToHistory = useCallback((text, mode) => {
    try {
      const historyStr = localStorage.getItem(STORAGE_KEY) || '[]';
      const history = JSON.parse(historyStr);

      const now = new Date();
      history.unshift({
        id: Date.now(),
        text,
        mode,
        timestamp: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        date: now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      });

      const updatedHistory = history.slice(0, MAX_HISTORY_ITEMS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
      setHistoryItems(updatedHistory);
    } catch (e) {
      console.error('Erro ao salvar no histórico:', e);
    }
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

  return { historyItems, addToHistory, clearHistory, restoreHistory, loadHistory };
}
