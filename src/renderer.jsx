import React from 'react';
import { createRoot } from 'react-dom/client';
import DictaApp from './components/DictaApp';
// Fonte empacotada no app: o link do Google Fonts bloqueava a montagem do React
// até a rede responder (offline, o atalho ficava sem resposta por segundos).
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  const root = createRoot(rootEl);
  root.render(
    <React.StrictMode>
      <DictaApp />
    </React.StrictMode>
  );
}
