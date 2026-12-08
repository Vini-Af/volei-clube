import type { Formato, Modalidade } from './tipos';

export const FORMATOS_PADRAO: Formato[] = [
  { id: 'md5', nome: 'Melhor de 5', modalidade: 'quadra', tipo: 'melhor', sets: 5, pontos: 25, pontosUltimo: 15, diferenca2: true, teto: null, tempos: 2, substituicoes: 6, trocaLado: null },
  { id: 'md3', nome: 'Melhor de 3', modalidade: 'quadra', tipo: 'melhor', sets: 3, pontos: 25, pontosUltimo: 15, diferenca2: true, teto: null, tempos: 2, substituicoes: 6, trocaLado: null },
  { id: 'fix3', nome: '3 sets fixos', modalidade: 'quadra', tipo: 'fixo', sets: 3, pontos: 25, pontosUltimo: 25, diferenca2: true, teto: null, tempos: 2, substituicoes: 6, trocaLado: null },
  { id: 'praia', nome: 'Praia oficial', modalidade: 'praia', tipo: 'melhor', sets: 3, pontos: 21, pontosUltimo: 15, diferenca2: true, teto: null, tempos: 1, substituicoes: 0, trocaLado: 7 },
  { id: 'praia1', nome: 'Set único', modalidade: 'praia', tipo: 'fixo', sets: 1, pontos: 21, pontosUltimo: 21, diferenca2: true, teto: null, tempos: 1, substituicoes: 0, trocaLado: 7 },
  { id: 'praia15', nome: 'Melhor de 3 curto', modalidade: 'praia', tipo: 'melhor', sets: 3, pontos: 15, pontosUltimo: 15, diferenca2: true, teto: null, tempos: 1, substituicoes: 0, trocaLado: 5 }
];

export const jogadorasEmQuadra = (m: Modalidade) => (m === 'quadra' ? 6 : 2);

/** sets necessários para vencer (só no tipo 'melhor') */
export const setsParaVencer = (f: Formato) => Math.ceil(f.sets / 2);

export const ehUltimoSet = (f: Formato, set: number) => set >= f.sets;

export const alvoDoSet = (f: Formato, set: number) => (ehUltimoSet(f, set) ? f.pontosUltimo : f.pontos);

/** O set terminou pela regra do formato? */
export function setTerminou(f: Formato, set: number, nos: number, eles: number): boolean {
  const alvo = alvoDoSet(f, set);
  const maior = Math.max(nos, eles);
  if (nos === eles) return false;
  if (f.teto !== null && maior >= f.teto) return true;
  if (maior < alvo) return false;
  return f.diferenca2 ? Math.abs(nos - eles) >= 2 : true;
}

/** O jogo terminou depois deste número de sets? */
export function jogoTerminou(f: Formato, setsNos: number, setsEles: number): boolean {
  if (f.tipo === 'melhor') return setsNos >= setsParaVencer(f) || setsEles >= setsParaVencer(f);
  return setsNos + setsEles >= f.sets;
}

export function descreverFormato(f: Formato): string {
  const partes: string[] = [];
  if (f.tipo === 'melhor') partes.push(f.sets === 1 ? '1 set' : 'Melhor de ' + f.sets);
  else partes.push(f.sets + (f.sets === 1 ? ' set' : ' sets fixos'));
  partes.push('sets de ' + f.pontos + (f.pontosUltimo !== f.pontos ? ' · último de ' + f.pontosUltimo : ''));
  if (f.teto) partes.push('teto ' + f.teto);
  if (!f.diferenca2) partes.push('sem 2 de diferença');
  if (f.trocaLado) partes.push('troca de lado a cada ' + f.trocaLado);
  return partes.join(' · ');
}

/** Limites seguros para o editor de formato */
export const LIMITES_FORMATO = {
  sets: [1, 7], pontos: [5, 40], pontosUltimo: [5, 40], teto: [0, 50], tempos: [0, 4], substituicoes: [0, 18], trocaLado: [0, 15]
} as const;

export function validarFormato(f: Formato): string[] {
  const erros: string[] = [];
  if (!f.nome.trim()) erros.push('Dê um nome ao formato.');
  if (f.teto !== null && f.teto < Math.max(f.pontos, f.pontosUltimo)) erros.push('O teto precisa ser maior ou igual aos pontos do set.');
  if (f.tipo === 'melhor' && f.sets % 2 === 0) erros.push('"Melhor de" precisa de número ímpar de sets.');
  return erros;
}
