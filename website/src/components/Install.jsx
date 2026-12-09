import { useState } from 'react';
import { CheckIcon, CopyIcon, DownloadIcon, Keys, DOWNLOAD_URL, GITHUB_URL } from './ui';

function Code({ code, t }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Sem permissão de área de transferência: o comando continua selecionável na tela.
    }
  }
  return (
    <div className="code">
      <code>{code}</code>
      <button type="button" className="copy" onClick={copy} aria-live="polite">
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? t.copied : t.copy}
      </button>
    </div>
  );
}

export default function Install({ t, download }) {
  return (
    <section className="section" id="instalar">
      <div className="wrap">
        <div className="section-head">
          <h2>{t.title}</h2>
          <p>{t.lede}</p>
        </div>
        <ol className="install-steps">
          {t.steps.map((step, i) => (
            <li key={step.title}>
              <span className="step-n" aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                {step.code ? (
                  <Code code={step.code} t={t} />
                ) : (
                  <a className="btn btn-primary step-btn" href={DOWNLOAD_URL}><DownloadIcon />{download}</a>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className="install-done">{t.done} <Keys keys={['Ctrl', 'Alt', 'D']} />.</p>
        <p className="devs">{t.devs} <a href={`${GITHUB_URL}#para-desenvolvedores`}>{t.devsLink}</a></p>
      </div>
    </section>
  );
}
