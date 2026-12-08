import type { LinhaStats } from './partida';
import type { Funcao } from './tipos';

export type Atributo = 'ATQ' | 'SAQ' | 'PAS' | 'BLQ' | 'LEV' | 'REG';
export const ATRIBUTOS: Atributo[] = ['ATQ', 'SAQ', 'PAS', 'BLQ', 'LEV', 'REG'];
export const NOME_ATRIBUTO: Record<Atributo, string> = { ATQ: 'ataque', SAQ: 'saque', PAS: 'passe', BLQ: 'bloqueio', LEV: 'levantamento', REG: 'regularidade' };
export const SIGLA: Record<Funcao, string> = { Levantadora: 'LEV', Oposta: 'OPO', Ponteira: 'PON', Central: 'CEN', 'Líbero': 'LÍB' };

/** Peso de cada atributo na nota geral, por função. */
export const PESOS: Record<Funcao, Partial<Record<Atributo, number>>> = {
  Ponteira: { ATQ: 0.3, PAS: 0.3, SAQ: 0.15, BLQ: 0.1, REG: 0.15 },
  Oposta: { ATQ: 0.55, BLQ: 0.15, SAQ: 0.1, REG: 0.2 },
  Central: { BLQ: 0.4, ATQ: 0.3, SAQ: 0.1, REG: 0.2 },
  Levantadora: { LEV: 0.5, SAQ: 0.15, BLQ: 0.1, REG: 0.25 },
  'Líbero': { PAS: 0.7, REG: 0.2, LEV: 0.1 }
};

/** Mínimo de ações para a nota do fundamento sair de 45 (amostra pequena). */
export const AMOSTRA_MINIMA = 20;
export const NOTA_SEM_AMOSTRA = 45;

const escala = (v: number, lo: number, hi: number) => Math.round(Math.max(40, Math.min(99, 40 + ((v - lo) / (hi - lo)) * 59)));

export interface Nota { attrs: Record<Atributo, number>; geral: number; nivel: 'ouro' | 'prata' | 'bronze' }

export function avaliar(l: LinhaStats, funcao: Funcao, sets: number): Nota {
  const aT = l.atq.pts + l.atq.err + l.atq.bloq + l.atq.cont;
  const sT = l.saq.ace + l.saq.jogo + l.saq.err;
  const rT = l.rec.A + l.rec.B + l.rec.C + l.rec.E;
  const lT = l.lev.ast + l.lev.boa + l.lev.ruim + l.lev.err;
  const acoes = aT + sT + rT;
  const erros = l.atq.err + l.atq.bloq + l.saq.err + l.rec.E;
  const attrs: Record<Atributo, number> = {
    ATQ: aT >= AMOSTRA_MINIMA ? escala(l.atq.pts / aT, 0.2, 0.5) : NOTA_SEM_AMOSTRA,
    SAQ: sT >= AMOSTRA_MINIMA ? escala((l.saq.ace - l.saq.err) / sT, -0.12, 0.08) : NOTA_SEM_AMOSTRA,
    PAS: rT >= AMOSTRA_MINIMA ? escala((3 * l.rec.A + 2 * l.rec.B + l.rec.C) / rT, 1.5, 2.6) : NOTA_SEM_AMOSTRA,
    BLQ: sets > 0 ? escala(l.blq.pts / sets, 0, 1) : NOTA_SEM_AMOSTRA,
    LEV: lT >= AMOSTRA_MINIMA ? escala((l.lev.ast + l.lev.boa) / lT, 0.5, 0.9) : NOTA_SEM_AMOSTRA,
    REG: acoes >= AMOSTRA_MINIMA ? escala(1 - erros / acoes, 0.78, 0.97) : NOTA_SEM_AMOSTRA
  };
  const pesos = PESOS[funcao];
  let geral = 0;
  for (const [k, w] of Object.entries(pesos)) geral += attrs[k as Atributo] * (w as number);
  geral = Math.round(geral);
  return { attrs, geral, nivel: geral >= 80 ? 'ouro' : geral >= 70 ? 'prata' : 'bronze' };
}

/** Atributos mais importantes da função primeiro (para a frente da carta). */
export const ordemAtributos = (funcao: Funcao): Atributo[] => {
  const p = PESOS[funcao];
  const principais = (Object.keys(p) as Atributo[]).sort((a, b) => (p[b] as number) - (p[a] as number));
  return principais.concat(ATRIBUTOS.filter((a) => !principais.includes(a)));
};

export const formula = (funcao: Funcao) => {
  const p = PESOS[funcao];
  return (Object.keys(p) as Atributo[]).sort((a, b) => (p[b] as number) - (p[a] as number))
    .map((k) => Math.round((p[k] as number) * 100) + '% ' + NOME_ATRIBUTO[k]).join(' + ');
};
