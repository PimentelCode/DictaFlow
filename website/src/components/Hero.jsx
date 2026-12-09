import { useEffect, useState } from 'react';
import { Bars, CheckIcon, DownloadIcon, GithubIcon, RichText, DOWNLOAD_URL, GITHUB_URL } from './ui';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Marca as palavras de "vício de fala" (que o ditado vai tirar) na frase falada.
function tokenize(spoken, fillers) {
  const words = spoken.split(' ').map((w) => ({ w, filler: false }));
  for (const f of fillers) {
    const parts = f.split(' ');
    for (let i = 0; i + parts.length <= words.length; i++) {
      if (parts.every((p, k) => words[i + k].w === p)) parts.forEach((_, k) => { words[i + k].filler = true; });
    }
  }
  return words;
}

// Cena: parada → gravando (palavras chegam) → transcrevendo → texto entra no cursor → pausa.
function Demo({ t }) {
  const still = reducedMotion();
  const [scene, setScene] = useState(0);
  // Abre com o primeiro exemplo já pronto: o campo nunca aparece vazio na primeira tela.
  const [phase, setPhase] = useState('done');
  const s = t.scenes[scene];
  const tokens = tokenize(s.spoken, s.fillers);
  const [words, setWords] = useState(tokens.length);
  const [chars, setChars] = useState(s.text.length);

  useEffect(() => {
    if (still) return undefined;
    const next = {
      idle: [700, () => setPhase('rec')],
      rec: words < tokens.length ? [170, () => setWords((n) => n + 1)] : [450, () => setPhase('proc')],
      proc: [1000, () => setPhase('type')],
      type: chars < s.text.length ? [16, () => setChars((n) => Math.min(s.text.length, n + 2))] : [0, () => setPhase('done')],
      done: [3400, () => go((scene + 1) % t.scenes.length)],
    }[phase];
    const id = setTimeout(next[1], next[0]);
    return () => clearTimeout(id);
  });

  function go(i) {
    setScene(i);
    setPhase(still ? 'done' : 'idle');
    setWords(0);
    setChars(0);
  }

  const shownWords = still ? tokens.length : words;
  const shownText = still ? s.text : s.text.slice(0, chars);
  const cleaned = still || phase === 'type' || phase === 'done';
  const seconds = Math.min(9, Math.round(words * 0.4));

  return (
    <figure className="demo" aria-label={t.label}>
      <div className="demo-stage" aria-hidden="true">
        <div className="sheet">
          <div className="sheet-head">
            <span>{s.where}</span>
            <span className="chip">{t.mode} {s.mode}</span>
          </div>
          <div className="sheet-body">
            <RichText text={shownText} />
            <span className={`caret${phase === 'type' ? ' typing' : ''}`} />
          </div>
        </div>
        <div className={`demo-pill is-${phase}`}>
          <span className="demo-tip">
            {phase === 'proc' ? t.processing : `${t.recording} 00:0${seconds}`}
          </span>
          <span className="pill">
            <span className="pill-btn pill-x"><svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg></span>
            {phase === 'type' ? <span className="pill-ok"><CheckIcon size={18} /></span> : <Bars />}
            <span className="pill-btn pill-stop" />
          </span>
        </div>
      </div>
      <figcaption className={`heard${cleaned ? ' cleaned' : ''}`}>
        <span className="heard-label">{t.heard}</span>
        <q aria-hidden="true">
          {tokens.slice(0, shownWords).map((tok, i) => (
            <span key={i} className={tok.filler ? 'filler' : undefined}>{tok.w} </span>
          ))}
        </q>
        <span className="sr-only">{s.spoken}. {s.where}: {s.text.replaceAll('`', '')}</span>
      </figcaption>
      <div className="scene-tabs" role="tablist" aria-label={t.mode}>
        {t.scenes.map((sc, i) => (
          <button key={sc.mode} type="button" role="tab" aria-selected={i === scene} onClick={() => go(i)}>
            {sc.mode}
          </button>
        ))}
      </div>
    </figure>
  );
}

export default function Hero({ t, lang }) {
  return (
    <section className="hero" id="top">
      <div className="wrap">
        <div className="hero-copy">
          <h1>
            {t.hero.title.split(/(?<=\.) /).map((line) => <span key={line} className="line">{line}</span>)}
          </h1>
          <p className="hero-lede">{t.hero.lede}</p>
          <div className="actions">
            <a className="btn btn-primary" href={DOWNLOAD_URL}><DownloadIcon />{t.hero.download}</a>
            <a className="btn btn-ghost" href={GITHUB_URL}><GithubIcon />{t.hero.github}</a>
          </div>
          <ul className="facts">
            {t.hero.facts.map((f) => <li key={f}><CheckIcon />{f}</li>)}
          </ul>
          <p className="hero-note">{t.hero.note}</p>
        </div>
        <Demo key={lang} t={t.demo} />
      </div>
    </section>
  );
}
