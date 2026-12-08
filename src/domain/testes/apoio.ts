import { FORMATOS_PADRAO } from '../formatos';
import type { ContextoJogo } from '../partida';
import type { Evento, Funcao } from '../tipos';

// Elenco de teste: ids curtos para ler os testes com facilidade
export const FUNCOES: Record<string, Funcao> = {
  vit: 'Levantadora', car: 'Oposta', mar: 'Central', jul: 'Ponteira', bru: 'Ponteira', lu: 'Central',
  dud: 'Líbero', lar: 'Ponteira', bia: 'Central', nin: 'Levantadora', tat: 'Oposta'
};
// rodízio 1: posição 1..6
export const ESCALACAO = ['vit', 'car', 'mar', 'jul', 'bru', 'lu'];

export const ctx = (over: Partial<ContextoJogo> = {}): ContextoJogo => ({
  formato: FORMATOS_PADRAO[0], libero: 'dud', liberoAuto: false, funcoes: FUNCOES, ...over
});

export const inicio = (saque: 'nos' | 'eles' = 'nos', escalacao = ESCALACAO): Evento => ({ tipo: 'inicioSet', escalacao, saque });
export const nos = (jogadora?: string, extra: Partial<Extract<Evento, { tipo: 'ponto' }>> = {}): Evento =>
  ({ tipo: 'ponto', lado: 'nos', jogadora, fundamento: jogadora ? 'ataque' : 'erroDelas', gira: true, ...extra });
export const eles = (extra: Partial<Extract<Evento, { tipo: 'ponto' }>> = {}): Evento => ({ tipo: 'ponto', lado: 'eles', gira: false, ...extra });
export const varios = (n: number, f: () => Evento) => Array.from({ length: n }, f);
