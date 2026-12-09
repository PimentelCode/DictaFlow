import React from 'react';
import { createRoot } from 'react-dom/client';
import Pill from './components/Pill';
import Hub from './components/Hub';
// Fontes empacotadas no app: link do Google Fonts bloqueava a montagem do React
// até a rede responder (offline, o atalho ficava sem resposta por segundos).
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import './index.css';

// Um bundle, duas janelas: main.js abre index.html#pill e index.html#hub.
const view = window.location.hash === '#hub' ? 'hub' : 'pill';
document.body.classList.add(`view-${view}`);

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      {view === 'hub' ? <Hub /> : <Pill />}
    </React.StrictMode>
  );
}
