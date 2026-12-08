import { beforeEach, describe, expect, it } from 'vitest';
import { adicionarEvento, criarJogo, desfazerUltimo, detalharEvento, eventosDoJogo, exportarTudo, importarTudo, prepararBanco, trocarBanco } from '../banco';
import { FORMATOS_PADRAO } from '../../domain/formatos';
import type { Jogo } from '../../domain/tipos';

let n = 0;
const jogo = (): Jogo => ({ id: 'j' + n, criadoEm: Date.now(), data: '2026-12-10', hora: '', local: '', adversario: 'Leoas', modalidade: 'quadra', formato: FORMATOS_PADRAO[0], modo: 'rapido', rodizioAuto: true, liberoAuto: false, libero: null, ajustes: {}, encerrado: false });

describe('banco local', () => {
  beforeEach(async () => { n++; trocarBanco('teste-' + n); await prepararBanco(); });

  it('cria formatos padrão e uniformes na primeira abertura, sem duplicar', async () => {
    const db = trocarBanco('teste-' + n);
    await prepararBanco();
    expect(await db.formatos.count()).toBe(FORMATOS_PADRAO.length);
    expect(await db.uniformes.count()).toBe(2);
  });

  it('guarda eventos em ordem e desfaz só o último', async () => {
    const j = jogo();
    await criarJogo(j, { tipo: 'inicioSet', escalacao: ['a', 'b', 'c', 'd', 'e', 'f'], saque: 'nos' });
    await adicionarEvento(j.id, { tipo: 'ponto', lado: 'nos', gira: false });
    await adicionarEvento(j.id, { tipo: 'ponto', lado: 'eles', gira: false });
    let evs = await eventosDoJogo(j.id);
    expect(evs.map((e) => e.ordem)).toEqual([0, 1, 2]);
    await desfazerUltimo(j.id);
    evs = await eventosDoJogo(j.id);
    expect(evs).toHaveLength(2);
    expect(evs[1].ev).toMatchObject({ lado: 'nos' });
  });

  it('nunca desfaz o início do jogo', async () => {
    const j = jogo();
    await criarJogo(j, { tipo: 'inicioSet', escalacao: ['a', 'b', 'c', 'd', 'e', 'f'], saque: 'nos' });
    expect(await desfazerUltimo(j.id)).toBe(false);
    expect(await eventosDoJogo(j.id)).toHaveLength(1);
  });

  it('detalhar um ponto não muda a ordem nem cria evento', async () => {
    const j = jogo();
    await criarJogo(j, { tipo: 'inicioSet', escalacao: ['a', 'b', 'c', 'd', 'e', 'f'], saque: 'nos' });
    const id = await adicionarEvento(j.id, { tipo: 'ponto', lado: 'nos', jogadora: 'b', gira: false });
    await detalharEvento(id as number, { fundamento: 'ataque', ataque: 'Saída' } as never);
    const evs = await eventosDoJogo(j.id);
    expect(evs).toHaveLength(2);
    expect(evs[1].ev).toMatchObject({ jogadora: 'b', fundamento: 'ataque', ataque: 'Saída' });
  });

  it('eventos de jogos diferentes não se misturam', async () => {
    const a = jogo(); const b = { ...jogo(), id: 'outro' + n };
    await criarJogo(a, { tipo: 'inicioSet', escalacao: [], saque: 'nos' });
    await criarJogo(b, { tipo: 'inicioSet', escalacao: [], saque: 'eles' });
    await adicionarEvento(a.id, { tipo: 'girar' });
    expect(await eventosDoJogo(a.id)).toHaveLength(2);
    expect(await eventosDoJogo(b.id)).toHaveLength(1);
  });

  it('backup exporta e restaura tudo igual', async () => {
    const db = trocarBanco('teste-' + n);
    const j = jogo();
    await db.jogadoras.add({ id: 'x', num: 7, nome: 'Carol', funcao: 'Oposta', modalidades: ['quadra'], camisa: 'G', short: 'G', situacao: 'Ativa', entregas: {} });
    await criarJogo(j, { tipo: 'inicioSet', escalacao: [], saque: 'nos' });
    const dump = JSON.parse(JSON.stringify(await exportarTudo()));
    trocarBanco('teste-restaura-' + n);
    await importarTudo(dump);
    const depois = await exportarTudo();
    expect(depois.jogadoras).toEqual(dump.jogadoras);
    expect(depois.eventos).toEqual(dump.eventos);
  });

  it('recusa arquivo de backup estranho', async () => {
    await expect(importarTudo({ versao: 99 } as never)).rejects.toThrow();
  });
});
