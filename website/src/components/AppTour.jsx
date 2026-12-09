import { useState } from 'react';

export default function AppTour({ t }) {
  const [active, setActive] = useState(0);
  const tab = t.tabs[active];

  return (
    <section className="section" id="app">
      <div className="wrap">
        <div className="section-head">
          <h2>{t.title}</h2>
          <p>{t.lede}</p>
        </div>
        <div className="seg" role="tablist">
          {t.tabs.map((tb, i) => (
            <button key={tb.id} type="button" role="tab" aria-selected={i === active} onClick={() => setActive(i)}>
              {tb.label}
            </button>
          ))}
        </div>
        <figure className="window" role="tabpanel">
          <div className="window-bar" aria-hidden="true">
            <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor"><path d="M0 5h10" /></svg>
            <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" fill="none"><rect x=".5" y=".5" width="9" height="9" /></svg>
            <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor"><path d="M0 0l10 10M10 0L0 10" /></svg>
          </div>
          <img src={`./img/hub-${tab.id}.webp`} alt={`${t.alt} ${tab.label}`} width="2080" height="1400" loading="lazy" />
        </figure>
        <p className="window-cap">{tab.caption}</p>
      </div>
    </section>
  );
}
