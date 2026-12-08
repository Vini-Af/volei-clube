import { describe, expect, it } from 'vitest';
import { FORMATOS_PADRAO } from '../formatos';
import { derivar, rodizioAtual } from '../partida';
import { ctx, eles, ESCALACAO, inicio, nos, varios } from './apoio';

describe('placar e saque', () => {
  it('soma pontos e passa o saque para quem pontuou', () => {
    const d = derivar([inicio('nos'), nos('car'), eles(), eles()], ctx());
    expect(d.estado.nos).toBe(1);
    expect(d.estado.eles).toBe(2);
    expect(d.estado.saque).toBe('eles');
  });

  it('registra o placar depois de cada evento', () => {
    const d = derivar([inicio(), nos('car'), eles()], ctx());
    expect(d.porEvento.map((p) => `${p.nos}-${p.eles}`)).toEqual(['0-0', '1-0', '1-1']);
  });

  it('desfazer é tirar o último evento: o estado volta exatamente ao anterior', () => {
    const evs = [inicio('eles'), nos('car'), eles(), nos('jul')];
    const antes = derivar(evs.slice(0, 3), ctx());
    const depois = derivar(evs.slice(0, 4).slice(0, -1), ctx());
    expect(depois.estado).toEqual(antes.estado);
  });
});

describe('rodízio', () => {
  it('gira só quando recuperamos o saque (side-out)', () => {
    const d = derivar([inicio('eles'), nos('car')], ctx());
    // posição 2 vai para a 1: Carol saca
    expect(d.estado.quadra[0]).toBe('car');
    expect(rodizioAtual(d.estado)).toBe(2);
  });

  it('não gira em ponto nosso com nosso saque', () => {
    const d = derivar([inicio('nos'), nos('car'), nos('jul')], ctx());
    expect(d.estado.quadra).toEqual(ESCALACAO);
  });

  it('respeita rodízio automático desligado (gira=false no evento)', () => {
    const d = derivar([inicio('eles'), nos('car', { gira: false })], ctx());
    expect(d.estado.quadra).toEqual(ESCALACAO);
  });

  it('volta ao rodízio 1 depois de 6 giros', () => {
    const evs = [inicio('nos')];
    for (let i = 0; i < 6; i++) evs.push(eles(), nos('car'));
    const d = derivar(evs, ctx());
    expect(d.estado.quadra).toEqual(ESCALACAO);
    expect(rodizioAtual(d.estado)).toBe(1);
  });

  it('giro manual também conta', () => {
    const d = derivar([inicio(), { tipo: 'girar' }], ctx());
    expect(d.estado.quadra[0]).toBe('car');
  });

  it('na praia a dupla alterna o saque', () => {
    const praia = FORMATOS_PADRAO.find((f) => f.id === 'praia')!;
    const d = derivar([inicio('eles', ['car', 'jul']), nos('car'), eles(), nos('jul')], ctx({ formato: praia, libero: null }));
    expect(d.estado.quadra[0]).toBe('car');
  });
});

describe('fim de set e de jogo', () => {
  it('avisa fim de set em 25 com 2 de diferença', () => {
    const d = derivar([inicio(), ...varios(25, () => nos('car')), ...varios(23, () => eles())], ctx());
    expect(d.fimSetPendente).toBe(true);
  });

  it('não termina em 25–24', () => {
    const d = derivar([inicio(), ...varios(24, () => eles()), ...varios(25, () => nos('car'))], ctx());
    expect(d.fimSetPendente).toBe(false);
  });

  it('tie-break do melhor de 5 vai até 15', () => {
    const evs = [];
    for (let s = 0; s < 4; s++) {
      evs.push(inicio(), ...varios(25, () => (s % 2 ? eles() : nos('car'))));
      evs.push({ tipo: 'fimSet' as const });
    }
    evs.push(inicio(), ...varios(15, () => nos('car')));
    const d = derivar(evs, ctx());
    expect(d.estado.set).toBe(5);
    expect(d.fimSetPendente).toBe(true);
  });

  it('melhor de 5 termina em 3 sets a 0', () => {
    const evs = [];
    for (let s = 0; s < 3; s++) evs.push(inicio(), ...varios(25, () => nos('car')), { tipo: 'fimSet' as const });
    const d = derivar(evs, ctx());
    expect(d.estado.encerrado).toBe(true);
    expect(d.estado.setsNos).toBe(3);
    expect(d.estado.parciais).toHaveLength(3);
  });

  it('3 sets fixos jogam os 3 mesmo com 2 a 0', () => {
    const fixo = FORMATOS_PADRAO.find((f) => f.id === 'fix3')!;
    const evs = [];
    for (let s = 0; s < 2; s++) evs.push(inicio(), ...varios(25, () => nos('car')), { tipo: 'fimSet' as const });
    expect(derivar(evs, ctx({ formato: fixo })).estado.encerrado).toBe(false);
  });

  it('teto encerra sem 2 de diferença', () => {
    const comTeto = { ...FORMATOS_PADRAO[0], teto: 30 };
    const evs = [inicio()];
    for (let i = 0; i < 29; i++) evs.push(nos('car'), eles());
    evs.push(nos('car'));
    expect(derivar(evs, ctx({ formato: comTeto })).fimSetPendente).toBe(true);
  });

  it('próximo set começa com o saque de quem recebeu primeiro', () => {
    const d = derivar([inicio('nos'), ...varios(25, () => nos('car')), { tipo: 'fimSet' }], ctx());
    expect(d.estado.saque).toBe('eles');
    expect(d.estado.aguardandoInicio).toBe(true);
  });

  it('praia avisa troca de lado a cada 7 pontos', () => {
    const praia = FORMATOS_PADRAO.find((f) => f.id === 'praia')!;
    const d = derivar([inicio('nos', ['car', 'jul']), ...varios(4, () => nos('car')), ...varios(3, () => eles())], ctx({ formato: praia, libero: null }));
    expect(d.trocarLado).toBe(true);
  });
});

describe('ajuste de placar (começar no meio do jogo)', () => {
  it('assume sets, placar, saque e escalação informados', () => {
    const d = derivar([{ tipo: 'ajuste', setsNos: 1, setsEles: 1, nos: 8, eles: 10, saque: 'eles', escalacao: ESCALACAO }, nos('car')], ctx());
    expect(d.estado.set).toBe(3);
    expect(d.estado.nos).toBe(9);
    expect(d.estado.parciaisDesconhecidas).toBe(2);
    expect(d.estado.quadra[0]).toBe('car');
  });
});

describe('correção de placar no meio do set', () => {
  it('mantém as parciais e as substituições já feitas', () => {
    const evs = [inicio(), ...varios(25, () => nos('car')), { tipo: 'fimSet' as const }, inicio(), { tipo: 'substituicao' as const, sai: 'bru', entra: 'lar' }, nos('car'),
      { tipo: 'ajuste' as const, setsNos: 1, setsEles: 0, nos: 5, eles: 3, saque: 'nos' as const, escalacao: ['vit', 'car', 'mar', 'jul', 'lar', 'lu'] }];
    const e = derivar(evs, ctx()).estado;
    expect(e.parciais).toEqual([{ nos: 25, eles: 0 }]);
    expect(e.subs).toHaveLength(1);
    expect(e.nos).toBe(5);
  });
});

describe('líbero', () => {
  it('sai sozinha quando o rodízio a leva para a rede (posição 4)', () => {
    // Duda entra na posição 5 no lugar da Bruna; um giro leva a posição 5 para a 4
    const d = derivar([inicio('nos'), { tipo: 'liberoEntra', no: 'bru' }, { tipo: 'girar' }], ctx());
    expect(d.estado.quadra[3]).toBe('bru');
    expect(d.estado.libero).toBeNull();
  });

  it('entra automaticamente no lugar da central do fundo quando recebemos', () => {
    // Lu (central) está na posição 6
    const d = derivar([inicio('eles')], ctx({ liberoAuto: true }));
    expect(d.estado.quadra[5]).toBe('dud');
    expect(d.estado.libero).toEqual({ id: 'dud', no: 'lu' });
  });

  it('não tira a central que está sacando', () => {
    const esc = ['mar', 'car', 'vit', 'jul', 'bru', 'lu'];
    const d = derivar([inicio('nos', esc)], ctx({ liberoAuto: true }));
    expect(d.estado.quadra[0]).toBe('mar');
  });
});
