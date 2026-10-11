import React, { useState, useRef, useEffect, memo } from 'react';
import { CopyIcon, CheckIcon, PasteIcon, SearchIcon, CloseIcon } from './Icons';

const COPIED_FEEDBACK_MS = 1400;

// Busca sem diferenciar maiúscula nem acento ("reuniao" acha "reunião").
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const dayKey = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

function whenLabel(item) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const day = item.date === dayKey(today) ? 'Hoje' : item.date === dayKey(yesterday) ? 'Ontem' : item.date;
  return day ? `${day} · ${item.timestamp}` : item.timestamp;
}

// Memoizado: com dezenas de cartas, re-renderizar a lista a cada tecla
// digitada em outro campo do painel é o que faz a UI engasgar.
function HistoryPane({ items, modeLabel, onCopy, onPaste, onClear }) {
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const copiedTimer = useRef(null);

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const q = fold(query.trim());
  const visible = q
    ? items.filter((item) => fold(item.text).includes(q) || fold(modeLabel(item.mode)).includes(q))
    : items;

  const copy = (item) => {
    onCopy(item.text);
    setCopiedId(item.id);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopiedId(null), COPIED_FEEDBACK_MS);
  };

  if (items.length === 0) {
    return (
      <div className="pane pane-fill">
        <div className="empty">
          <p className="empty-title">Nenhum ditado ainda</p>
          <p>Aperte <kbd>Ctrl</kbd><kbd>Alt</kbd><kbd>D</kbd>, fale e aperte de novo.<br />O texto aparece aqui.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pane pane-fill">
      <div className="search">
        <SearchIcon size={14} />
        <input
          className="search-input"
          type="text"
          placeholder="Buscar no histórico"
          aria-label="Buscar no histórico"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.stopPropagation(); setQuery(''); } }}
        />
        {query && (
          <button className="icon-btn" onClick={() => setQuery('')} aria-label="Limpar busca" title="Limpar busca">
            <CloseIcon size={12} />
          </button>
        )}
      </div>

      <div className="pane-head">
        <span>
          {q ? `${visible.length} de ${items.length}` : items.length} ditado{items.length === 1 ? '' : 's'}
        </span>
        <button className="link link-danger" onClick={onClear}>Limpar tudo</button>
      </div>

      <ul className="scroll-list" aria-label="Ditados">
        {visible.length === 0 && (
          <li className="empty empty-inline">Nada com “{query.trim()}”.</li>
        )}
        {visible.map((item) => (
          <li key={item.id} className="card">
            <div className="card-head">
              <span className="badge">{modeLabel(item.mode)}</span>
              <span className="card-time">{whenLabel(item)}</span>
            </div>
            <p className="card-text">{item.text}</p>
            <div className="card-actions">
              <button
                className={`action ${copiedId === item.id ? 'done' : ''}`}
                onClick={() => copy(item)}
                title="Copiar para a área de transferência"
              >
                {copiedId === item.id ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                {copiedId === item.id ? 'Copiado' : 'Copiar'}
              </button>
              <button
                className="action action-accent"
                onClick={() => onPaste(item.text)}
                title="Colar de novo onde está o cursor"
              >
                <PasteIcon size={13} />
                Colar no cursor
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default memo(HistoryPane);
