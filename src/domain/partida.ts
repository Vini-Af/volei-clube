import { jogoTerminou, setTerminou } from './formatos';
import type { Evento, Formato, Funcao, Lado, TipoAtaque } from './tipos';
import { TIPOS_ATAQUE } from './tipos';

/** Contadores por jogadora, por fundamento. */
export interface LinhaStats {
  atq: { pts: number; err: number; bloq: number; cont: number };
  rec: { A: number; B: number; C: number; E: number };
  saq: { ace: number; jogo: number; err: number };
  lev: { ast: number; boa: number; ruim: number; err: number };
  blq: { pts: number; toque: number; err: number };
  /** pontos marcados sem fundamento informado ("outro") */
  extra: number;
  /** erros nossos sem fundamento ("outro erro nosso") */
  outrosErros: number;
}

export const linhaVazia = (): LinhaStats => ({
  atq: { pts: 0, err: 0, bloq: 0, cont: 0 },
  rec: { A: 0, B: 0, C: 0, E: 0 },
  saq: { ace: 0, jogo: 0, err: 0 },
  lev: { ast: 0, boa: 0, ruim: 0, err: 0 },
  blq: { pts: 0, toque: 0, err: 0 },
  extra: 0,
  outrosErros: 0
});

export interface StatsJogo {
  porJogadora: Record<string, LinhaStats>;
  tiposAtaque: Record<TipoAtaque, { p: number; e: number }>;
  setsJogados: Record<string, number>;
  pontosPorFundamento: { ataque: number; bloqueio: number; saque: number; outro: number; erroDelas: number };
  pontosDados: number;
}

export interface Estado {
  set: number;
  setsNos: number;
  setsEles: number;
  nos: number;
  eles: number;
  saque: Lado;
  /** ids por posição: índice 0 = posição 1 */
  quadra: string[];
  libero: { id: string; no: string } | null;
  subs: { sai: string; entra: string }[];
  tempos: { nos: number; eles: number };
  parciais: { nos: number; eles: number }[];
  /** sets jogados antes de a marcação começar (placar ajustado) */
  parciaisDesconhecidas: number;
  /** quantas vezes o time girou neste set; o rodízio exibido é (giros % n) + 1 */
  giros: number;
  primeiroSaque: Lado;
  escalacaoInicial: string[];
  aguardandoInicio: boolean;
  encerrado: boolean;
}

export interface Derivado {
  estado: Estado;
  /** placar e set depois de cada evento (mesma ordem da lista) */
  porEvento: { set: number; nos: number; eles: number }[];
  stats: StatsJogo;
  /** a regra do formato diz que o set acabou, falta confirmar */
  fimSetPendente: boolean;
  /** praia: hora de trocar de lado */
  trocarLado: boolean;
}

export interface ContextoJogo {
  formato: Formato;
  libero: string | null;
  liberoAuto: boolean;
  funcoes: Record<string, Funcao>;
}

const girarArray = (q: string[]) => q.map((_, i) => q[(i + 1) % q.length]);

function estadoInicial(): Estado {
  return {
    set: 1, setsNos: 0, setsEles: 0, nos: 0, eles: 0, saque: 'nos', quadra: [], libero: null, subs: [], tempos: { nos: 0, eles: 0 },
    parciais: [], parciaisDesconhecidas: 0, giros: 0, primeiroSaque: 'nos', escalacaoInicial: [], aguardandoInicio: true, encerrado: false
  };
}

/**
 * Calcula todo o estado do jogo a partir da lista de eventos.
 * É a única fonte da verdade: tela de jogo, planilha, resumo e cartas usam este resultado.
 */
export function derivar(eventos: Evento[], ctx: ContextoJogo): Derivado {
  const e: Estado = estadoInicial();
  const porEvento: Derivado['porEvento'] = [];
  const porJogadora: Record<string, LinhaStats> = {};
  const linha = (id: string) => (porJogadora[id] = porJogadora[id] || linhaVazia());
  const tiposAtaque = Object.fromEntries(TIPOS_ATAQUE.map((t) => [t.tipo, { p: 0, e: 0 }])) as StatsJogo['tiposAtaque'];
  const setsComJogadora: Record<number, Set<string>> = {};
  const marcar = (id: string) => { (setsComJogadora[e.set] = setsComJogadora[e.set] || new Set()).add(id); };
  const pf = { ataque: 0, bloqueio: 0, saque: 0, outro: 0, erroDelas: 0 };
  let pontosDados = 0;
  const n = () => e.quadra.length;

  const liberoSaiSeNaRede = () => {
    // posição 4 (índice 3) é rede: a líbero não pode ficar lá
    if (e.libero && n() === 6 && e.quadra[3] === e.libero.id) {
      e.quadra[3] = e.libero.no;
      e.libero = null;
    }
  };
  const liberoEntraAuto = () => {
    if (!ctx.liberoAuto || !ctx.libero || e.libero || n() !== 6) return;
    if (e.quadra.includes(ctx.libero)) return;
    // fundo = posições 1, 6 e 5; quem está sacando (posição 1 com nosso saque) fica
    const fundo = [0, 5, 4].filter((i) => !(i === 0 && e.saque === 'nos'));
    const i = fundo.find((idx) => ctx.funcoes[e.quadra[idx]] === 'Central');
    if (i === undefined) return;
    e.libero = { id: ctx.libero, no: e.quadra[i] };
    e.quadra[i] = ctx.libero;
    marcar(ctx.libero);
  };
  const girar = () => {
    if (!n()) return;
    e.quadra = girarArray(e.quadra);
    e.giros++;
    liberoSaiSeNaRede();
  };

  for (const ev of eventos) {
    switch (ev.tipo) {
      case 'inicioSet': {
        e.quadra = ev.escalacao.slice();
        e.escalacaoInicial = ev.escalacao.slice();
        e.saque = ev.saque;
        e.primeiroSaque = ev.saque;
        e.nos = 0; e.eles = 0; e.giros = 0; e.subs = []; e.tempos = { nos: 0, eles: 0 }; e.libero = null;
        e.aguardandoInicio = false;
        ev.escalacao.forEach(marcar);
        liberoEntraAuto();
        break;
      }
      case 'ajuste': {
        // mesmo set: é só correção de placar, mantém parciais, substituições e tempos já registrados
        const mesmoSet = !e.aguardandoInicio && ev.setsNos === e.setsNos && ev.setsEles === e.setsEles && e.quadra.length > 0;
        if (!mesmoSet) {
          e.parciais = []; e.parciaisDesconhecidas = ev.setsNos + ev.setsEles;
          e.giros = 0; e.subs = []; e.tempos = { nos: 0, eles: 0 }; e.primeiroSaque = ev.saque;
          e.escalacaoInicial = ev.escalacao.slice();
        }
        e.setsNos = ev.setsNos; e.setsEles = ev.setsEles; e.set = ev.setsNos + ev.setsEles + 1;
        e.nos = ev.nos; e.eles = ev.eles; e.saque = ev.saque;
        e.quadra = ev.escalacao.slice(); e.libero = null;
        e.aguardandoInicio = false; e.encerrado = false;
        ev.escalacao.forEach(marcar);
        liberoEntraAuto();
        break;
      }
      case 'ponto': {
        const servidor = e.saque === 'nos' && n() ? e.quadra[0] : null;
        const levantadora = e.quadra.find((id) => ctx.funcoes[id] === 'Levantadora' && id !== ev.jogadora) || null;
        let saqueResolvido = false;
        if (ev.lado === 'nos') {
          e.nos++;
          if (ev.jogadora) {
            const l = linha(ev.jogadora);
            switch (ev.fundamento) {
              case 'ataque':
                l.atq.pts++; pf.ataque++;
                if (ev.ataque) tiposAtaque[ev.ataque].p++;
                if (levantadora) linha(levantadora).lev.ast++;
                break;
              case 'bloqueio': l.blq.pts++; pf.bloqueio++; break;
              case 'saque': l.saq.ace++; pf.saque++; if (ev.jogadora === servidor) saqueResolvido = true; break;
              default: l.extra++; pf.outro++;
            }
          } else {
            pf.erroDelas++;
          }
          if (e.saque === 'eles' && ev.gira) girar();
          e.saque = 'nos';
        } else {
          e.eles++;
          if (ev.motivo && ev.motivo !== 'pontoDelas') pontosDados++;
          if (ev.jogadora) {
            const l = linha(ev.jogadora);
            switch (ev.motivo) {
              case 'erroAtaque': l.atq.err++; if (ev.ataque) tiposAtaque[ev.ataque].e++; break;
              case 'ataqueBloqueado': l.atq.bloq++; if (ev.ataque) tiposAtaque[ev.ataque].e++; break;
              case 'erroSaque': l.saq.err++; if (ev.jogadora === servidor) saqueResolvido = true; break;
              case 'erroRecepcao': l.rec.E++; break;
              case 'outroErro': l.outrosErros++; break;
            }
          }
          e.saque = 'eles';
        }
        // saque que entrou e virou rali conta como "em jogo"
        if (servidor && !saqueResolvido) linha(servidor).saq.jogo++;
        liberoEntraAuto();
        break;
      }
      case 'girar': girar(); break;
      case 'substituicao': {
        const i = e.quadra.indexOf(ev.sai);
        if (i >= 0) { e.quadra[i] = ev.entra; e.subs.push({ sai: ev.sai, entra: ev.entra }); marcar(ev.entra); }
        break;
      }
      case 'liberoEntra': {
        const i = e.quadra.indexOf(ev.no);
        if (ctx.libero && i >= 0 && !e.libero) { e.libero = { id: ctx.libero, no: ev.no }; e.quadra[i] = ctx.libero; marcar(ctx.libero); }
        break;
      }
      case 'liberoSai': {
        if (e.libero) { const i = e.quadra.indexOf(e.libero.id); if (i >= 0) e.quadra[i] = e.libero.no; e.libero = null; }
        break;
      }
      case 'tempo': e.tempos[ev.lado]++; break;
      case 'corrigirEscalacao': e.quadra = ev.escalacao.slice(); e.libero = null; ev.escalacao.forEach(marcar); break;
      case 'fimSet': {
        if (e.nos === e.eles) break;
        e.parciais.push({ nos: e.nos, eles: e.eles });
        if (e.nos > e.eles) e.setsNos++; else e.setsEles++;
        const proximo: Lado = e.primeiroSaque === 'nos' ? 'eles' : 'nos';
        e.encerrado = jogoTerminou(ctx.formato, e.setsNos, e.setsEles);
        e.nos = 0; e.eles = 0; e.subs = []; e.tempos = { nos: 0, eles: 0 }; e.libero = null; e.giros = 0;
        e.set++;
        e.saque = proximo; e.primeiroSaque = proximo;
        e.aguardandoInicio = !e.encerrado;
        break;
      }
    }
    porEvento.push({ set: e.set, nos: e.nos, eles: e.eles });
  }

  const setsJogados: Record<string, number> = {};
  Object.values(setsComJogadora).forEach((s) => s.forEach((id) => { setsJogados[id] = (setsJogados[id] || 0) + 1; }));
  const ultimo = eventos[eventos.length - 1];
  const total = e.nos + e.eles;
  return {
    estado: e,
    porEvento,
    stats: { porJogadora, tiposAtaque, setsJogados, pontosPorFundamento: pf, pontosDados },
    fimSetPendente: !e.encerrado && !e.aguardandoInicio && setTerminou(ctx.formato, e.set, e.nos, e.eles),
    trocarLado: !!ctx.formato.trocaLado && !!ultimo && ultimo.tipo === 'ponto' && total > 0 && total % ctx.formato.trocaLado === 0
  };
}

/** Rodízio exibido (1 a n) */
export const rodizioAtual = (e: Estado) => (e.quadra.length ? (e.giros % e.quadra.length) + 1 : 1);

/** Ao marcar ponto nosso: o rodízio gira se estávamos recebendo e o automático está ligado */
export const deveGirar = (e: Estado, rodizioAuto: boolean) => rodizioAuto && e.saque === 'eles';
