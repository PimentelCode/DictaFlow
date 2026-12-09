import React, { useState, useEffect, useRef, useCallback } from 'react';
import useSettings, { parseVocabulary } from '../hooks/useSettings';
import useHistory from '../hooks/useHistory';
import { MODES, PROVIDERS, modeLabel, providerOf } from '../catalog';
import HistoryPane from './HistoryPane';
import logo from '../assets/logo_transparent.svg';
import { HomeIcon, BookIcon, SlidersIcon, GearIcon, CloseIcon, PlusIcon, EyeIcon, EyeOffIcon } from './Icons';

const SECTIONS = [
  { id: 'home', label: 'Início', Icon: HomeIcon },
  { id: 'dictionary', label: 'Dicionário', Icon: BookIcon },
  { id: 'modes', label: 'Modos', Icon: SlidersIcon },
  { id: 'settings', label: 'Configurações', Icon: GearIcon }
];

const TOAST_MS = 2200;
const UNDO_TOAST_MS = 5000;
const numberFormat = new Intl.NumberFormat('pt-BR');

export const Keys = ({ keys }) => keys.split('+').map((k) => <kbd key={k}>{k}</kbd>);

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
}

// ─── Início ────────────────────────────────────────────────
function HomeView({ stats, items, mode, onClear, onCopied }) {
  return (
    <>
      <header className="page-head">
        <h1>{greeting()}</h1>
        <p className="lede">
          Clique em qualquer campo de texto, aperte <Keys keys="Ctrl+Alt+D" /> e fale.
          Aperte de novo e o texto aparece no cursor.
        </p>
      </header>

      <dl className="tally">
        <div><dt>Palavras ditadas</dt><dd>{numberFormat.format(stats.words)}</dd></div>
        <div><dt>Ditados</dt><dd>{numberFormat.format(stats.dictations)}</dd></div>
        <div><dt>Modo padrão</dt><dd>{modeLabel(mode)}</dd></div>
      </dl>

      <HistoryPane items={items} onClear={onClear} onCopied={onCopied} emptyMark={logo} />
    </>
  );
}

// ─── Dicionário ────────────────────────────────────────────
function DictionaryView({ text, setText }) {
  const [draft, setDraft] = useState('');
  const terms = parseVocabulary(text);

  const add = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setText(parseVocabulary(`${text}\n${draft}`).join('\n'));
    setDraft('');
  };
  const remove = (term) => setText(terms.filter((t) => t !== term).join('\n'));

  return (
    <>
      <header className="page-head">
        <h1>Dicionário</h1>
        <p className="lede">
          Nomes, siglas e palavras que só você usa. Escreva do jeito certo e o Whisper passa a acertar.
        </p>
      </header>

      <form className="add-row" onSubmit={add}>
        <input
          className="input"
          aria-label="Novo termo"
          placeholder="Ex.: PimentelCode, CNPJ, nome de um cliente"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
        />
        <button className="btn" type="submit" disabled={!draft.trim()}>
          <PlusIcon size={14} /> Adicionar
        </button>
      </form>

      {terms.length > 0 ? (
        <ul className="terms" aria-label="Termos do dicionário">
          {terms.map((term) => (
            <li key={term} className="term">
              {term}
              <button className="icon-btn" onClick={() => remove(term)} aria-label={`Remover ${term}`} title="Remover">
                <CloseIcon size={12} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nenhum termo ainda. Separe vários com vírgula.</p>
      )}

      <p className="note">Termos de tecnologia (Claude, Supabase, deploy, commit…) já vêm prontos.</p>
    </>
  );
}

// ─── Modos ─────────────────────────────────────────────────
function ModesView({ mode, setMode }) {
  return (
    <>
      <header className="page-head">
        <h1>Modos</h1>
        <p className="lede">Como o texto sai depois que você fala. O escolhido vale para todo ditado.</p>
      </header>

      <div className="mode-list" role="radiogroup" aria-label="Modo padrão">
        {MODES.map((m) => (
          <label key={m.id} className="mode-row">
            <input type="radio" name="mode" checked={mode === m.id} onChange={() => setMode(m.id)} />
            <span>
              <span className="mode-name">{m.label}</span>
              <span className="mode-desc">{m.desc}</span>
            </span>
          </label>
        ))}
      </div>

      <p className="note">
        Sem o Ollama, os modos usam regras simples: tiram vícios de fala e montam e-mail e lista.
        Com o Ollama e o modelo qwen2.5:7b instalados, uma IA no seu computador reescreve o texto.
      </p>
    </>
  );
}

// ─── Configurações ─────────────────────────────────────────
function SettingsView({ settings }) {
  const [showKey, setShowKey] = useState(false);
  const provider = providerOf(settings.provider);
  const keyState = {
    gemini: [settings.geminiKey, settings.setGeminiKey],
    openai: [settings.openaiKey, settings.setOpenaiKey],
    groq: [settings.groqKey, settings.setGroqKey]
  }[provider.id];

  return (
    <>
      <header className="page-head">
        <h1>Configurações</h1>
        <p className="lede">Tudo é salvo na hora, só neste computador.</p>
      </header>

      <section className="block">
        <h2>Transcrição</h2>
        <div className="segmented" role="radiogroup" aria-label="Motor de transcrição">
          {PROVIDERS.map((p) => (
            <label key={p.id}>
              <input type="radio" name="provider" checked={settings.provider === p.id} onChange={() => settings.setProvider(p.id)} />
              <span>{p.label}</span>
            </label>
          ))}
        </div>
        <p className="help">{provider.model}</p>

        {keyState && (
          <div className="field">
            <label htmlFor="api-key">Chave da API {provider.label}</label>
            <div className="input-wrap">
              <input
                id="api-key"
                className="input"
                type={showKey ? 'text' : 'password'}
                placeholder={provider.placeholder}
                value={keyState[0]}
                onChange={(e) => keyState[1](e.target.value.trim())}
                spellCheck={false}
                autoComplete="off"
              />
              <button
                className="icon-btn"
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Esconder chave' : 'Mostrar chave'}
                title={showKey ? 'Esconder chave' : 'Mostrar chave'}
              >
                {showKey ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
              </button>
            </div>
            <p className="help">
              {keyState[0] ? 'Chave salva.' : 'Sem chave, o ditado não funciona.'} Crie em <span className="url">{provider.keyUrl}</span>.
            </p>
          </div>
        )}
      </section>

      <section className="block">
        <h2>Atalhos</h2>
        <dl className="shortcuts">
          <div><dt>Começar ou parar o ditado</dt><dd><Keys keys="Ctrl+Alt+D" /></dd></div>
          <div><dt>Descartar a gravação</dt><dd><kbd>Esc</kbd></dd></div>
          <div><dt>Abrir ou fechar esta janela</dt><dd><Keys keys="Ctrl+Alt+P" /></dd></div>
          <div><dt>Abrir esta janela pela barrinha</dt><dd>Botão direito nela</dd></div>
        </dl>
      </section>
    </>
  );
}

// ─── Janela principal ──────────────────────────────────────
export default function Hub() {
  const [section, setSection] = useState('home');
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const settings = useSettings();
  const { historyItems, stats, clearHistory, restoreHistory } = useHistory();

  useEffect(() => window.api?.onNavigate((id) => {
    if (SECTIONS.some((s) => s.id === id)) setSection(id);
  }), []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const showToast = useCallback((message, action = null) => {
    clearTimeout(toastTimer.current);
    setToast({ message, action, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? UNDO_TOAST_MS : TOAST_MS);
  }, []);

  const handleClear = useCallback(() => {
    const previous = historyItems;
    clearHistory();
    showToast('Histórico limpo.', {
      label: 'Desfazer',
      run: () => { restoreHistory(previous); setToast(null); }
    });
  }, [historyItems, clearHistory, restoreHistory, showToast]);

  const handleCopied = useCallback(() => showToast('Copiado.'), [showToast]);
  const provider = providerOf(settings.provider);

  return (
    <div className="hub">
      <aside className="side">
        <div className="brand">
          <img src={logo} alt="" />
          <span>DictaFlow</span>
        </div>

        <nav className="nav" aria-label="Seções">
          {SECTIONS.map(({ id, label, Icon }) => (
            <button
              key={id}
              className="nav-item"
              aria-current={section === id ? 'page' : undefined}
              onClick={() => setSection(id)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <p><strong>{provider.label}</strong> · {provider.id === 'local' ? 'no seu computador' : 'na nuvem'}</p>
          <p><Keys keys="Ctrl+Alt+D" /> para ditar</p>
        </div>
      </aside>

      <main className="main">
        <div className="titlebar" />
        <div className="content" key={section}>
          {section === 'home' && (
            <HomeView stats={stats} items={historyItems} mode={settings.mode} onClear={handleClear} onCopied={handleCopied} />
          )}
          {section === 'dictionary' && <DictionaryView text={settings.vocabularyText} setText={settings.setVocabularyText} />}
          {section === 'modes' && <ModesView mode={settings.mode} setMode={settings.setMode} />}
          {section === 'settings' && <SettingsView settings={settings} />}
        </div>

        {toast && (
          <div className="toast" role="status" key={toast.key}>
            <span>{toast.message}</span>
            {toast.action && <button onClick={toast.action.run}>{toast.action.label}</button>}
          </div>
        )}
      </main>
    </div>
  );
}
