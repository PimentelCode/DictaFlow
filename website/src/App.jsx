import { useEffect, useState } from 'react';
import translations from './i18n';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import How from './components/How';
import Modes from './components/Modes';
import AppTour from './components/AppTour';
import Local from './components/Local';
import Install from './components/Install';
import Footer from './components/Footer';

function initialLang() {
  const saved = localStorage.getItem('lang');
  if (saved in translations) return saved;
  return navigator.language?.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en';
}

export default function App() {
  const [lang, setLang] = useState(initialLang);
  const t = translations[lang];

  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang;
    document.title = t.meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description);
  }, [lang, t]);

  return (
    <>
      <a className="skip" href="#main">{lang === 'en' ? 'Skip to content' : 'Pular para o conteúdo'}</a>
      <Navbar t={t} lang={lang} setLang={setLang} />
      <main id="main">
        <Hero t={t} lang={lang} />
        <How t={t.how} />
        <Modes t={t.modes} />
        <AppTour t={t.app} />
        <Local t={t.local} />
        <Install t={t.install} download={t.hero.download} />
      </main>
      <Footer t={t} />
    </>
  );
}
