import { HashRouter, Route, Routes } from 'react-router-dom';
import { Cartas } from './telas/Cartas';
import { Elenco } from './telas/Elenco';
import { Inicio } from './telas/Inicio';
import { Jogo } from './telas/Jogo';
import { NovoJogo } from './telas/NovoJogo';
import { Planilha } from './telas/Planilha';
import { Prancheta } from './telas/Prancheta';
import { Resumo } from './telas/Resumo';

// HashRouter: funciona offline e em qualquer hospedagem estática sem configuração de servidor
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/novo" element={<NovoJogo />} />
        <Route path="/jogo/:id" element={<Jogo />} />
        <Route path="/jogo/:id/planilha" element={<Planilha />} />
        <Route path="/jogo/:id/resumo" element={<Resumo />} />
        <Route path="/prancheta" element={<Prancheta />} />
        <Route path="/elenco" element={<Elenco />} />
        <Route path="/cartas" element={<Cartas />} />
        <Route path="*" element={<Inicio />} />
      </Routes>
    </HashRouter>
  );
}
