import { describe, expect, it } from 'vitest';
import { avaliar } from '../cartas';
import { ajustarPara, aplicarAjustes, destaquesAtaque, errosDe, pontosDe, somenteNumero, totaisTime } from '../estatisticas';
import { derivar, linhaVazia } from '../partida';
import { podeSubstituir } from '../substituicao';
import { ctx, eles, inicio, nos } from './apoio';

describe('estatísticas automáticas', () => {
  it('ponto de ataque conta para a atacante, para o tipo e vira assistência da levantadora', () => {
    const d = derivar([inicio('nos'), nos('car', { ataque: 'Saída' })], ctx());
    expect(d.stats.porJogadora.car.atq.pts).toBe(1);
    expect(d.stats.tiposAtaque['Saída'].p).toBe(1);
    expect(d.stats.porJogadora.vit.lev.ast).toBe(1);
  });

  it('saque que vira rali conta "em jogo" para quem sacou', () => {
    const d = derivar([inicio('nos'), nos('car'), eles()], ctx());
    expect(d.stats.porJogadora.vit.saq.jogo).toBe(2);
  });

  it('ace não conta como em jogo', () => {
    const d = derivar([inicio('nos'), nos('vit', { fundamento: 'saque' })], ctx());
    expect(d.stats.porJogadora.vit.saq).toEqual({ ace: 1, jogo: 0, err: 0 });
  });

  it('erro de saque vai para a sacadora e não conta em jogo', () => {
    const d = derivar([inicio('nos'), eles({ motivo: 'erroSaque', jogadora: 'vit' })], ctx());
    expect(d.stats.porJogadora.vit.saq).toEqual({ ace: 0, jogo: 0, err: 1 });
    expect(d.stats.pontosDados).toBe(1);
  });

  it('erros do adversário somam pontos do time sem jogadora', () => {
    const d = derivar([inicio(), nos(), nos()], ctx());
    expect(d.stats.pontosPorFundamento.erroDelas).toBe(2);
    expect(d.estado.nos).toBe(2);
  });

  it('pontos por jogadora + erros delas = placar do time (uma fonte só)', () => {
    const evs = [inicio('eles'), nos('car', { ataque: 'Saída' }), nos('jul', { fundamento: 'bloqueio' }), nos(), eles(), nos('vit', { fundamento: 'saque' })];
    const d = derivar(evs, ctx());
    const pts = Object.values(d.stats.porJogadora).reduce((a, l) => a + pontosDe(l), 0);
    expect(pts + d.stats.pontosPorFundamento.erroDelas).toBe(d.estado.nos);
  });

  it('ataque bloqueado conta como bloqueado e como erro do tipo de ataque', () => {
    const d = derivar([inicio(), eles({ motivo: 'ataqueBloqueado', jogadora: 'car', ataque: 'Pipe' })], ctx());
    expect(d.stats.porJogadora.car.atq.bloq).toBe(1);
    expect(d.stats.tiposAtaque.Pipe.e).toBe(1);
    expect(errosDe(d.stats.porJogadora.car)).toBe(1);
  });

  it('conta sets jogados por jogadora, incluindo quem entrou', () => {
    const d = derivar([inicio(), { tipo: 'substituicao', sai: 'bru', entra: 'lar' }], ctx());
    expect(d.stats.setsJogados.lar).toBe(1);
    expect(d.stats.setsJogados.bru).toBe(1);
  });
});

describe('ajustes manuais da planilha', () => {
  it('digitar um valor guarda só a diferença e soma sobre o automático', () => {
    const d = derivar([inicio(), nos('car')], ctx());
    const aj = ajustarPara({}, 1, 'atq', 'car', 'pts', 4);
    expect(aj).toEqual({ 'atq.car.pts': 3 });
    expect(aplicarAjustes(d.stats, aj).car.atq.pts).toBe(4);
  });

  it('ponto novo marcado depois do ajuste continua somando', () => {
    const aj = { 'atq.car.pts': 3 };
    const d = derivar([inicio(), nos('car'), nos('car')], ctx());
    expect(aplicarAjustes(d.stats, aj).car.atq.pts).toBe(5);
  });

  it('voltar ao valor automático apaga o ajuste', () => {
    expect(ajustarPara({ 'rec.jul.A': 2 }, 3, 'rec', 'jul', 'A', 3)).toEqual({});
  });

  it('recepção digitada para quem não tem eventos cria a linha', () => {
    const d = derivar([inicio()], ctx());
    expect(aplicarAjustes(d.stats, { 'rec.dud.A': 5 }).dud.rec.A).toBe(5);
  });

  it('nunca fica negativo', () => {
    const d = derivar([inicio()], ctx());
    expect(aplicarAjustes(d.stats, { 'rec.dud.A': -5 }).dud.rec.A).toBe(0);
  });

  it('campo só aceita números', () => {
    expect(somenteNumero('1a2')).toBe(12);
    expect(somenteNumero('')).toBe(0);
    expect(somenteNumero('-7')).toBe(7);
    expect(somenteNumero('99999')).toBe(999);
  });
});

describe('indicadores', () => {
  it('passe A+B do time', () => {
    const l = linhaVazia(); l.rec = { A: 3, B: 1, C: 1, E: 0 };
    expect(totaisTime({ x: l }).passeAB).toBe('80%');
  });

  it('destaques de ataque ignoram tipos com menos de 3 ações', () => {
    const r = destaquesAtaque({ Entrada: { p: 5, e: 1 }, 'Saída': { p: 1, e: 0 }, Meio: { p: 1, e: 3 }, Pipe: { p: 0, e: 0 }, Fundo: { p: 0, e: 0 }, Largada: { p: 0, e: 0 } });
    expect(r.melhor?.tipo).toBe('Entrada');
    expect(r.pior?.tipo).toBe('Meio');
  });
});

describe('substituições', () => {
  const base = () => derivar([inicio()], ctx()).estado;

  it('permite a troca normal', () => {
    expect(podeSubstituir(base(), 6, 'bru', 'lar').ok).toBe(true);
  });

  it('titular só volta no lugar de quem a substituiu', () => {
    const e = derivar([inicio(), { tipo: 'substituicao', sai: 'bru', entra: 'lar' }], ctx()).estado;
    expect(podeSubstituir(e, 6, 'car', 'bru').ok).toBe(false);
    expect(podeSubstituir(e, 6, 'lar', 'bru').ok).toBe(true);
  });

  it('quem já saiu e voltou não troca mais', () => {
    const e = derivar([inicio(), { tipo: 'substituicao', sai: 'bru', entra: 'lar' }, { tipo: 'substituicao', sai: 'lar', entra: 'bru' }], ctx()).estado;
    expect(podeSubstituir(e, 6, 'bru', 'tat').ok).toBe(false);
  });

  it('respeita o limite por set', () => {
    expect(podeSubstituir(base(), 0, 'bru', 'lar').ok).toBe(false);
  });

  it('contador zera no set seguinte', () => {
    const e = derivar([inicio(), { tipo: 'substituicao', sai: 'bru', entra: 'lar' }, ...Array(25).fill(nos('car')), { tipo: 'fimSet' }, inicio()], ctx()).estado;
    expect(e.subs).toHaveLength(0);
  });
});

describe('cartas', () => {
  it('amostra pequena fica em 45', () => {
    const n = avaliar(linhaVazia(), 'Ponteira', 0);
    expect(n.attrs.ATQ).toBe(45);
    expect(n.attrs.PAS).toBe(45);
  });

  it('nota fica entre 40 e 99 e define o nível', () => {
    const l = linhaVazia();
    l.atq = { pts: 200, err: 0, bloq: 0, cont: 10 };
    l.blq.pts = 100;
    const n = avaliar(l, 'Oposta', 10);
    expect(n.attrs.ATQ).toBe(99);
    expect(n.geral).toBeLessThanOrEqual(99);
    expect(n.nivel).toBe('ouro');
  });
});
