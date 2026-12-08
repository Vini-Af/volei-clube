import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { avaliar, ordemAtributos, SIGLA } from '../domain/cartas';
import type { LinhaStats } from '../domain/partida';
import type { Jogadora } from '../domain/tipos';

export function Segmentado<T extends string>({ opcoes, valor, aoMudar, rotulo }: { opcoes: [T, string][]; valor: T; aoMudar: (v: T) => void; rotulo: string }) {
  return (
    <div className="seg" role="group" aria-label={rotulo}>
      {opcoes.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={valor === v} onClick={() => aoMudar(v)}>{label}</button>
      ))}
    </div>
  );
}

export function Interruptor({ ligado, aoMudar, children }: { ligado: boolean; aoMudar: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className="interruptor" aria-pressed={ligado} onClick={() => aoMudar(!ligado)}>
      <span className="trilho" aria-hidden="true" />
      {children}
    </button>
  );
}

export function Stepper({ rotulo, dica, valor, min, max, aoMudar, mostrar }: { rotulo: string; dica?: string; valor: number; min: number; max: number; aoMudar: (v: number) => void; mostrar?: string }) {
  return (
    <div className="stepper">
      <div className="cresce" style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>{rotulo}</span>
        {dica && <span className="sub">{dica}</span>}
      </div>
      <button type="button" className="btn btn-icone" aria-label={'Diminuir ' + rotulo} disabled={valor <= min} onClick={() => aoMudar(Math.max(min, valor - 1))}>−</button>
      <div className="num valor" aria-live="polite">{mostrar ?? valor}</div>
      <button type="button" className="btn btn-icone" aria-label={'Aumentar ' + rotulo} disabled={valor >= max} onClick={() => aoMudar(Math.min(max, valor + 1))}>+</button>
    </div>
  );
}

export function Topo({ voltar, titulo, sub, children }: { voltar?: string; titulo: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="topo">
      {voltar && <Link to={voltar} className="btn btn-icone" aria-label="Voltar"><Icone nome="voltar" /></Link>}
      <div className="topo-titulo">
        <h1>{titulo}</h1>
        {sub && <span className="sub">{sub}</span>}
      </div>
      {children}
    </header>
  );
}

const CAMINHOS: Record<string, ReactNode> = {
  voltar: <path d="M15 18l-6-6 6-6" />,
  desfazer: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  girar: <><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></>,
  planilha: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16" /></>,
  prancheta: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3h6v3H9z" /><circle cx="9.5" cy="12" r="1.5" /><path d="M13 16l3-4" /></>,
  tempo: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>,
  ajuste: <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  camera: <><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="4" /></>,
  compartilhar: <><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><path d="M16 6l-4-4-4 4M12 2v14" /></>,
  mais: <path d="M12 5v14M5 12h14" />
};

export function Icone({ nome, tam = 20 }: { nome: keyof typeof CAMINHOS | string; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {CAMINHOS[nome]}
    </svg>
  );
}

export const nomeCurto = (j?: Jogadora | null) => (j ? j.nome : '—');
export const numero = (j?: Jogadora | null) => (j && j.num !== null ? String(j.num) : '–');

/** Carta da jogadora no estilo de cartas de jogador. */
export function Carta({ j, linha, sets, tamanho = 'media', aoTocar }: { j: Jogadora; linha: LinhaStats; sets: number; tamanho?: 'grande' | 'media' | 'mini'; aoTocar?: () => void }) {
  const n = avaliar(linha, j.funcao, sets);
  const attrs = ordemAtributos(j.funcao).slice(0, 6);
  const dim = tamanho === 'grande' ? { w: 260, h: 364, nota: 64, nome: 22, at: 22, ini: 72 } : tamanho === 'media' ? { w: 150, h: 210, nota: 36, nome: 14, at: 15, ini: 40 } : { w: 92, h: 130, nota: 28, nome: 11, at: 0, ini: 24 };
  const apagada = j.situacao !== 'Ativa';
  const conteudo = (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' }}>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span className="num" style={{ fontSize: dim.nota }}>{n.geral}</span>
          <span style={{ fontSize: tamanho === 'mini' ? 10 : 12, fontWeight: 800, letterSpacing: '0.06em' }}>{SIGLA[j.funcao]}</span>
        </div>
        {tamanho !== 'mini' && <span className="num" style={{ width: dim.nota, height: dim.nota, borderRadius: 999, border: '2px solid currentColor', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: dim.nota / 2 }}>{numero(j)}</span>}
      </div>
      <div className="num" style={{ fontSize: dim.ini, opacity: 0.35, textAlign: 'center', width: '100%', lineHeight: 1.1 }}>{j.nome[0]}</div>
      <div style={{ fontSize: dim.nome, fontWeight: 800, textAlign: 'center', textTransform: 'uppercase', width: '100%', borderBottom: tamanho === 'mini' ? 0 : '1px solid currentColor', paddingBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{j.nome}</div>
      {tamanho !== 'mini' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1px 8px', fontSize: tamanho === 'grande' ? 15 : 12, width: '100%' }}>
          {attrs.map((a) => <span key={a}><strong className="num" style={{ fontSize: dim.at }}>{n.attrs[a]}</strong> {a}</span>)}
        </div>
      ) : apagada ? <span style={{ fontSize: 9, fontWeight: 700 }}>{j.situacao.toUpperCase()}</span> : null}
    </>
  );
  const estilo = { width: dim.w, height: dim.h, padding: tamanho === 'grande' ? '20px 20px 30px' : tamanho === 'media' ? '12px 12px 18px' : '9px 6px 12px', gap: 4, opacity: apagada ? 0.45 : 1, alignItems: tamanho === 'mini' ? 'center' : 'stretch', flexShrink: 0 } as const;
  return aoTocar
    ? <button type="button" className={'carta ' + n.nivel} style={estilo} onClick={aoTocar} aria-label={`Carta de ${j.nome}, nota ${n.geral}`}>{conteudo}</button>
    : <div className={'carta ' + n.nivel} style={estilo}>{conteudo}</div>;
}
