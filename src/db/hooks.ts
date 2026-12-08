import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { aplicarAjustes } from '../domain/estatisticas';
import { derivar, linhaVazia, type Derivado, type LinhaStats } from '../domain/partida';
import type { EventoSalvo, Funcao, Jogadora, Jogo } from '../domain/tipos';
import { db, eventosDoJogo } from './banco';

export const ordenarPorNumero = (a: Jogadora, b: Jogadora) => (a.num ?? 999) - (b.num ?? 999) || a.nome.localeCompare(b.nome);

export function useJogadoras() {
  const lista = useLiveQuery(() => db.jogadoras.toArray(), []);
  return useMemo(() => {
    const ordenadas = (lista || []).slice().sort(ordenarPorNumero);
    const porId: Record<string, Jogadora> = {};
    ordenadas.forEach((j) => { porId[j.id] = j; });
    return { carregado: !!lista, lista: ordenadas, porId };
  }, [lista]);
}

export const funcoesDe = (porId: Record<string, Jogadora>) => {
  const f: Record<string, Funcao> = {};
  Object.values(porId).forEach((j) => { f[j.id] = j.funcao; });
  return f;
};

export interface DadosJogo {
  jogo: Jogo;
  eventos: EventoSalvo[];
  d: Derivado;
  /** estatísticas por jogadora já com os ajustes manuais */
  linhas: Record<string, LinhaStats>;
}

export function calcularJogo(jogo: Jogo, eventos: EventoSalvo[], porId: Record<string, Jogadora>): DadosJogo {
  const d = derivar(eventos.map((e) => e.ev), { formato: jogo.formato, libero: jogo.libero, liberoAuto: jogo.liberoAuto, funcoes: funcoesDe(porId) });
  return { jogo, eventos, d, linhas: aplicarAjustes(d.stats, jogo.ajustes) };
}

/** Jogo, eventos e tudo que se calcula a partir deles. */
export function useJogo(id: string | undefined) {
  const { porId, carregado } = useJogadoras();
  const jogo = useLiveQuery(() => (id ? db.jogos.get(id) : undefined), [id]);
  const eventos = useLiveQuery(() => (id ? eventosDoJogo(id) : []), [id]);
  return useMemo(() => {
    if (!jogo || !eventos || !carregado) return { carregando: jogo === undefined || !eventos || !carregado, dados: null as DadosJogo | null, porId };
    return { carregando: false, dados: calcularJogo(jogo, eventos, porId), porId };
  }, [jogo, eventos, porId, carregado]);
}

export const linhaDe = (linhas: Record<string, LinhaStats>, id: string) => linhas[id] || linhaVazia();
