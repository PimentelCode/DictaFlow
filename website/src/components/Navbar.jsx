import { DOWNLOAD_URL } from './ui';

export default function Navbar({ t, lang, setLang }) {
  return (
    <header className="topbar">
      <div className="wrap">
        <a className="brand" href="#top" aria-label="DictaFlow">
          <img src="./favicon.svg" alt="" width="40" height="40" />
          <span>DictaFlow</span>
        </a>
        <nav className="nav-links" aria-label={t.nav.menu}>
          <a href="#como-funciona">{t.nav.how}</a>
          <a href="#modos">{t.nav.modes}</a>
          <a href="#app">{t.nav.app}</a>
          <a href="#privacidade">{t.nav.local}</a>
          <a href="#instalar">{t.nav.install}</a>
        </nav>
        <div className="lang" role="group" aria-label={t.nav.lang}>
          {[['pt-BR', 'PT'], ['en', 'EN']].map(([code, label]) => (
            <button key={code} type="button" aria-pressed={lang === code} lang={code} onClick={() => setLang(code)}>
              {label}
            </button>
          ))}
        </div>
        <a className="btn btn-primary btn-small" href={DOWNLOAD_URL}>{t.nav.download}</a>
      </div>
    </header>
  );
}
