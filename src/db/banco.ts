import Dexie, { type Table } from 'dexie';
import { FORMATOS_PADRAO } from '../domain/formatos';
import type { Evento, EventoSalvo, Formato, Jogada, Jogadora, Jogo, Uniforme } from '../domain/tipos';

/** Banco local do aparelho (IndexedDB). Fonte única de dados do app. */
class Banco extends Dexie {
  jogadoras!: Table<Jogadora, string>;
  uniformes!: Table<Uniforme, string>;
  formatos!: Table<Formato & { padrao?: boolean }, string>;
  jogos!: Table<Jogo, string>;
  eventos!: Table<EventoSalvo, number>;
  jogadas!: Table<Jogada, string>;

  constructor(nome = 'volei-clube') {
    super(nome);
    this.version(1).stores({
      jogadoras: 'id, num, nome',
      uniformes: 'id',
      formatos: 'id, modalidade',
      jogos: 'id, criadoEm, encerrado',
      eventos: '++id, jogoId, [jogoId+ordem]',
      jogadas: 'id, modalidade'
    });
  }
}

export let db = new Banco();

/** Para testes: banco novo e vazio */
export function trocarBanco(nome: string) {
  db = new Banco(nome);
  return db;
}

export const novoId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

/** Primeira abertura: formatos padrão e uniformes base. */
export async function prepararBanco() {
  await db.transaction('rw', db.formatos, db.uniformes, async () => {
    if ((await db.formatos.count()) === 0) {
      await db.formatos.bulkAdd(FORMATOS_PADRAO.map((f) => ({ ...f, padrao: f.id === 'md5' || f.id === 'praia' })));
    }
    if ((await db.uniformes.count()) === 0) {
      await db.uniformes.bulkAdd([
        { id: 'kit1', nome: 'Uniforme 1', cor: '#FB923C', uso: 'Jogos em casa' },
        { id: 'kit2', nome: 'Uniforme 2', cor: '#3B82F6', uso: 'Jogos fora' }
      ]);
    }
  });
}

// ---------- eventos do jogo ----------

export async function eventosDoJogo(jogoId: string): Promise<EventoSalvo[]> {
  return db.eventos.where('[jogoId+ordem]').between([jogoId, Dexie.minKey], [jogoId, Dexie.maxKey]).toArray();
}

export async function adicionarEvento(jogoId: string, ev: Evento) {
  return db.transaction('rw', db.eventos, async () => {
    const ultimo = await db.eventos.where('[jogoId+ordem]').between([jogoId, Dexie.minKey], [jogoId, Dexie.maxKey]).last();
    const ordem = ultimo ? ultimo.ordem + 1 : 0;
    return db.eventos.add({ jogoId, ordem, criadoEm: Date.now(), ev });
  });
}

/** Desfazer = apagar o último evento. Nunca apaga o início do jogo. */
export async function desfazerUltimo(jogoId: string) {
  return db.transaction('rw', db.eventos, async () => {
    const lista = await db.eventos.where('[jogoId+ordem]').between([jogoId, Dexie.minKey], [jogoId, Dexie.maxKey]).toArray();
    if (lista.length <= 1) return false;
    await db.eventos.delete(lista[lista.length - 1].id!);
    return true;
  });
}

/** Completa o detalhe de um evento já salvo (ex.: tipo do ponto escolhido depois do toque). */
export async function detalharEvento(id: number, patch: Partial<Evento>) {
  const salvo = await db.eventos.get(id);
  if (!salvo) return;
  await db.eventos.update(id, { ev: { ...salvo.ev, ...patch } as Evento });
}

export async function criarJogo(jogo: Jogo, primeiro: Evento) {
  await db.transaction('rw', db.jogos, db.eventos, async () => {
    await db.jogos.add(jogo);
    await db.eventos.add({ jogoId: jogo.id, ordem: 0, criadoEm: Date.now(), ev: primeiro });
  });
}

export async function apagarJogo(id: string) {
  await db.transaction('rw', db.jogos, db.eventos, async () => {
    await db.eventos.where('jogoId').equals(id).delete();
    await db.jogos.delete(id);
  });
}

// ---------- backup ----------

export async function exportarTudo() {
  const [jogadoras, formatos, jogos, eventos, jogadas, uniformes] = await Promise.all([
    db.jogadoras.toArray(), db.formatos.toArray(), db.jogos.toArray(), db.eventos.toArray(), db.jogadas.toArray(),
    db.uniformes.toArray().then((us) => us.map(({ fotoFrente: _f, fotoCostas: _c, ...u }) => u))
  ]);
  return { versao: 1, exportadoEm: new Date().toISOString(), jogadoras, formatos, jogos, eventos, jogadas, uniformes };
}

export async function importarTudo(dados: Awaited<ReturnType<typeof exportarTudo>>) {
  if (!dados || dados.versao !== 1) throw new Error('Arquivo de backup não reconhecido.');
  await db.transaction('rw', [db.jogadoras, db.formatos, db.jogos, db.eventos, db.jogadas, db.uniformes], async () => {
    await Promise.all([db.jogadoras.clear(), db.formatos.clear(), db.jogos.clear(), db.eventos.clear(), db.jogadas.clear(), db.uniformes.clear()]);
    await db.jogadoras.bulkAdd(dados.jogadoras);
    await db.formatos.bulkAdd(dados.formatos);
    await db.jogos.bulkAdd(dados.jogos);
    await db.eventos.bulkAdd(dados.eventos);
    await db.jogadas.bulkAdd(dados.jogadas);
    await db.uniformes.bulkAdd(dados.uniformes);
  });
}
