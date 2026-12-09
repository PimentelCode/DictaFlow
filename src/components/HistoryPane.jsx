import React, { useState, useRef, useEffect, memo } from 'react';
import { modeLabel } from '../catalog';
import { CopyIcon, CheckIcon, SearchIcon, CloseIcon } from './Icons';

const COPIED_FEEDBACK_MS = 1400;

// Busca sem diferenciar maiúscula nem acento ("reuniao" acha "reunião").
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/** "Hoje", "Ontem" ou "segunda-feira, 7 de dezembro" (o id do item é o horário do ditado). */
function dayLabel(item) {
  const when = new Date(item.id);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(when, today)) return 'Hoje';
  if (sameDay(when, yesterday)) return 'Ontem';
  return when.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function groupByDay(items) {
  const groups = [];
  for (const item of items) {
    const label = dayLabel(item);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

// Memoizado: com dezenas de ditados, re-renderizar a lista a cada tecla
// digitada em outro campo é o que faz a janela engasgar.
function HistoryPane({ items, onClear, onCopied, emptyMark }) {
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const copiedTimer = useRef(null);

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const q = fold(query.trim());
  const visible = q
    ? items.filter((item) => fold(item.text).includes(q) || fold(modeLabel(item.mode)).includes(q))
    : items;

  const copy = (item) => {
    navigator.clipboard.writeText(item.text);
    onCopied();
    setCopiedId(item.id);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopiedId(null), COPIED_FEEDBACK_MS);
  };

  return (
    <section aria-labelledby="history-title">
      <div className="section-head">
        <h2 id="history-title">Histórico</h2>
        {items.length > 0 && (
          <>
            <div className="search">
              <SearchIcon size={14} />
              <input
                type="text"
                placeholder="Buscar"
                aria-label="Buscar no histórico"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
              />
              {query && (
                <button className="icon-btn icon-btn-sm" onClick={() => setQuery('')} aria-label="Limpar busca">
                  <CloseIcon size={11} />
                </button>
              )}
            </div>
            <button className="link-btn" onClick={onClear}>Limpar</button>
          </>
        )}
      </div>

      {items.length === 0 && (
        <div className="empty">
          <img src={emptyMark} alt="" />
          <p className="empty-title">Nenhum ditado ainda</p>
          <p>Seus ditados aparecem aqui, do mais novo para o mais antigo.</p>
        </div>
      )}

      {items.length > 0 && visible.length === 0 && (
        <p className="muted search-miss">Nada com “{query.trim()}”.</p>
      )}

      {groupByDay(visible).map((group) => (
        <div className="day" key={group.label}>
          <h3 className="day-label">{group.label}</h3>
          <ul className="entries">
            {group.items.map((item) => (
              <li key={item.id} className="entry">
                <time className="entry-time" dateTime={new Date(item.id).toISOString()}>{item.timestamp}</time>
                <p className="entry-text">{item.text}</p>
                <span className="entry-mode">{modeLabel(item.mode)}</span>
                <button
                  className={`icon-btn ${copiedId === item.id ? 'done' : ''}`}
                  onClick={() => copy(item)}
                  aria-label="Copiar texto"
                  title="Copiar"
                >
                  {copiedId === item.id ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default memo(HistoryPane);
