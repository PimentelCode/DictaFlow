import { useRef, useState } from 'react';
import { ArrowDown, RichText } from './ui';

export default function Modes({ t }) {
  const [active, setActive] = useState(1);
  const tabs = useRef([]);
  const mode = t.items[active];

  // Setas trocam de modo, como numa lista de abas.
  function onKeyDown(e) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (active + step + t.items.length) % t.items.length;
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <section className="section" id="modos">
      <div className="wrap">
        <div className="section-head">
          <h2>{t.title}</h2>
          <p>{t.lede}</p>
        </div>
        <div className="modes">
          <div className="mode-list" role="tablist" aria-orientation="vertical" onKeyDown={onKeyDown}>
            {t.items.map((m, i) => (
              <button
                key={m.id}
                ref={(el) => { tabs.current[i] = el; }}
                type="button"
                role="tab"
                id={`tab-${m.id}`}
                aria-selected={i === active}
                aria-controls="mode-panel"
                tabIndex={i === active ? 0 : -1}
                className="mode-tab"
                onClick={() => setActive(i)}
              >
                <strong>{m.label}</strong>
                <span>{m.desc}</span>
              </button>
            ))}
          </div>
          <div className="mode-panel" id="mode-panel" role="tabpanel" aria-labelledby={`tab-${mode.id}`}>
            <span className="label">{t.spoken}</span>
            <p className="mode-said">“{mode.spoken}”</p>
            <span className="mode-arrow"><ArrowDown /></span>
            <span className="label">{t.out}</span>
            <p className="mode-out" key={mode.id}><RichText text={mode.out} /></p>
          </div>
        </div>
        <p className="mode-note">{t.note}</p>
      </div>
    </section>
  );
}
