import { linhaVazia, type LinhaStats, type StatsJogo } from './partida';
import type { AjustesManuais, Funcao } from './tipos';

export type CategoriaId = 'atq' | 'rec' | 'saq' | 'lev' | 'blq';

export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) + '%' : '—');
export const sinal = (a: number, b: number) => (b > 0 ? (a > 0 ? '+' : a < 0 ? '−' : '') + Math.round((Math.abs(a) / b) * 100) + '%' : '—');
export const decimal = (v: number, casas = 1) => v.toFixed(casas).replace('.', ',');

interface Categoria {
  id: CategoriaId;
  titulo: string;
  desc: string;
  campos: [string, string][];
  /** quem aparece na tabela */
  mostra: (funcao: Funcao, v: Record<string, number>) => boolean;
  kpis: [string, (v: Record<string, number>, sets: number) => string | number][];
}

const tAtq = (v: Record<string, number>) => v.pts + v.err + v.bloq + v.cont;
const tRec = (v: Record<string, number>) => v.A + v.B + v.C + v.E;
const tSaq = (v: Record<string, number>) => v.ace + v.jogo + v.err;
const tLev = (v: Record<string, number>) => v.ast + v.boa + v.ruim + v.err;

export const CATEGORIAS: Categoria[] = [
  {
    id: 'atq', titulo: 'Ataque', desc: 'Em jogo = bola atacada que foi defendida ou voltou',
    campos: [['pts', 'Pontos'], ['err', 'Erros'], ['bloq', 'Bloqueado'], ['cont', 'Em jogo']],
    mostra: (f) => f !== 'Líbero',
    kpis: [['Tentativas', tAtq], ['Aprov.', (v) => pct(v.pts, tAtq(v))], ['Eficiência', (v) => sinal(v.pts - v.err - v.bloq, tAtq(v))]]
  },
  {
    id: 'rec', titulo: 'Recepção', desc: 'A = na mão da levantadora · B = com opções · C = só bola alta',
    campos: [['A', 'A'], ['B', 'B'], ['C', 'C'], ['E', 'Erro']],
    mostra: () => true,
    kpis: [['Total', tRec], ['Positivo', (v) => pct(v.A + v.B, tRec(v))], ['Perfeito', (v) => pct(v.A, tRec(v))],
      ['Média', (v) => (tRec(v) ? decimal((3 * v.A + 2 * v.B + v.C) / tRec(v), 2) : '—')]]
  },
  {
    id: 'saq', titulo: 'Saque', desc: 'Em jogo entra sozinho quando o saque vira rali',
    campos: [['ace', 'Ace'], ['jogo', 'Em jogo'], ['err', 'Erro']],
    mostra: (f) => f !== 'Líbero',
    kpis: [['Tentativas', tSaq], ['% Ace', (v) => pct(v.ace, tSaq(v))], ['% Erro', (v) => pct(v.err, tSaq(v))], ['Eficiência', (v) => sinal(v.ace - v.err, tSaq(v))]]
  },
  {
    id: 'lev', titulo: 'Levantamento', desc: 'Virou ponto entra sozinho para a levantadora em quadra',
    campos: [['ast', 'Virou ponto'], ['boa', 'Boa'], ['ruim', 'Ruim'], ['err', 'Erro']],
    mostra: (f, v) => f === 'Levantadora' || tLev(v) > 0,
    kpis: [['Tentativas', tLev], ['% Ponto', (v) => pct(v.ast, tLev(v))], ['% Erro', (v) => pct(v.err, tLev(v))]]
  },
  {
    id: 'blq', titulo: 'Bloqueio', desc: 'Amorteceu = tocou e a bola ficou em jogo do nosso lado',
    campos: [['pts', 'Ponto'], ['toque', 'Amorteceu'], ['err', 'Erro']],
    mostra: (f) => f !== 'Líbero',
    kpis: [['Total', (v) => v.pts + v.toque + v.err], ['Pts/set', (v, sets) => (sets ? decimal(v.pts / sets) : '—')]]
  }
];

export const chaveAjuste = (cat: CategoriaId, jogadora: string, campo: string) => cat + '.' + jogadora + '.' + campo;

/** Soma os ajustes manuais da planilha sobre os números automáticos. Nenhum valor fica negativo. */
export function aplicarAjustes(stats: StatsJogo, ajustes: AjustesManuais): Record<string, LinhaStats> {
  const out: Record<string, LinhaStats> = {};
  for (const [id, l] of Object.entries(stats.porJogadora)) out[id] = JSON.parse(JSON.stringify(l));
  for (const [k, delta] of Object.entries(ajustes)) {
    const [cat, id, campo] = k.split('.') as [CategoriaId, string, string];
    const l = (out[id] = out[id] || linhaVazia());
    const grupo = l[cat] as Record<string, number>;
    if (grupo && campo in grupo) grupo[campo] = Math.max(0, grupo[campo] + delta);
  }
  return out;
}

/** Novo ajuste para que a célula mostre `valor` (o resto continua automático). */
export function ajustarPara(ajustes: AjustesManuais, automatico: number, cat: CategoriaId, jogadora: string, campo: string, valor: number): AjustesManuais {
  const k = chaveAjuste(cat, jogadora, campo);
  const novo = { ...ajustes };
  const delta = Math.max(0, Math.floor(valor)) - automatico;
  if (delta === 0) delete novo[k]; else novo[k] = delta;
  return novo;
}

/** Só números: tira letras e símbolos; vazio vira 0. */
export const somenteNumero = (texto: string, max = 3) => {
  const limpo = String(texto ?? '').replace(/[^0-9]/g, '').slice(0, max);
  return limpo === '' ? 0 : parseInt(limpo, 10);
};

export const pontosDe = (l: LinhaStats) => l.atq.pts + l.saq.ace + l.blq.pts + l.extra;
export const errosDe = (l: LinhaStats) => l.atq.err + l.atq.bloq + l.saq.err + l.rec.E + l.lev.err + l.blq.err + l.outrosErros;

/** Soma linhas de vários jogos (temporada). */
export function somarLinhas(linhas: LinhaStats[]): LinhaStats {
  const t = linhaVazia();
  for (const l of linhas) {
    for (const cat of ['atq', 'rec', 'saq', 'lev', 'blq'] as const) {
      const a = t[cat] as Record<string, number>, b = l[cat] as Record<string, number>;
      for (const k of Object.keys(a)) a[k] += b[k];
    }
    t.extra += l.extra; t.outrosErros += l.outrosErros;
  }
  return t;
}

export interface TotaisTime { passeAB: string; aprovAtaque: string; aces: number; errosSaque: number; bloqueios: number }

export function totaisTime(linhas: Record<string, LinhaStats>): TotaisTime {
  const t = somarLinhas(Object.values(linhas));
  return {
    passeAB: pct(t.rec.A + t.rec.B, t.rec.A + t.rec.B + t.rec.C + t.rec.E),
    aprovAtaque: pct(t.atq.pts, t.atq.pts + t.atq.err + t.atq.bloq + t.atq.cont),
    aces: t.saq.ace, errosSaque: t.saq.err, bloqueios: t.blq.pts
  };
}

/** Tipo de ataque mais e menos eficiente (precisa de pelo menos 3 ações para entrar). */
export function destaquesAtaque(tipos: StatsJogo['tiposAtaque']) {
  const lista = Object.entries(tipos).map(([tipo, v]) => ({ tipo, p: v.p, e: v.e, tot: v.p + v.e, r: v.p + v.e ? v.p / (v.p + v.e) : 0 }));
  const validos = lista.filter((t) => t.tot >= 3);
  const melhor = validos.slice().sort((a, b) => b.r - a.r || b.tot - a.tot)[0] || null;
  const pior = validos.slice().sort((a, b) => a.r - b.r || b.tot - a.tot)[0] || null;
  return { lista, melhor, pior: pior && melhor && pior.tipo === melhor.tipo ? null : pior };
}
