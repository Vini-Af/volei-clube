import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { prepararBanco } from './db/banco';
import './estilo.css';

// pede ao navegador para não apagar os dados do time quando faltar espaço
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => undefined);

prepararBanco().finally(() => {
  ReactDOM.createRoot(document.getElementById('raiz')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
