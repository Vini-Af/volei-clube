import type { Estado } from './partida';

export interface SituacaoSub {
  /** já saiu e voltou (ou entrou e saiu): não troca mais neste set */
  fechada: boolean;
  /** com quem está "casada" neste set */
  parceira: string | null;
}

/** Regra oficial: cada titular sai e volta uma vez por set, sempre trocando com a mesma reserva. */
export function situacao(e: Estado, id: string): SituacaoSub {
  const vezes = e.subs.filter((s) => s.sai === id || s.entra === id).length;
  const par = e.subs.find((s) => s.sai === id || s.entra === id);
  return { fechada: vezes >= 2, parceira: par ? (par.sai === id ? par.entra : par.sai) : null };
}

export interface Checagem { ok: boolean; motivo?: string }

export function podeSubstituir(e: Estado, limite: number, sai: string, entra: string): Checagem {
  if (e.subs.length >= limite) return { ok: false, motivo: 'Limite de ' + limite + ' substituições neste set.' };
  if (!e.quadra.includes(sai)) return { ok: false, motivo: 'Quem sai precisa estar em quadra.' };
  if (e.libero && (e.libero.id === sai)) return { ok: false, motivo: 'A líbero troca pelo botão de líbero.' };
  if (e.libero && e.libero.no === entra) return { ok: false, motivo: 'Ela está fora só por causa da líbero.' };
  if (e.quadra.includes(entra)) return { ok: false, motivo: 'Quem entra já está em quadra.' };
  const s = situacao(e, sai), t = situacao(e, entra);
  if (s.fechada) return { ok: false, motivo: 'Ela já saiu e voltou neste set.' };
  if (t.fechada) return { ok: false, motivo: 'Ela já entrou e saiu neste set.' };
  if (s.parceira && s.parceira !== entra) return { ok: false, motivo: 'Ela só pode sair para a mesma jogadora voltar.' };
  if (t.parceira && t.parceira !== sai) return { ok: false, motivo: 'Ela só pode voltar no lugar de quem a substituiu.' };
  return { ok: true };
}
