import { useState } from 'react';
import { detalharEvento } from '../../db/banco';
import type { Estado } from '../../domain/partida';
import { MOTIVOS, TIPOS_ATAQUE, type EventoSalvo, type Fundamento, type Jogadora, type Motivo } from '../../domain/tipos';

/** Painel que abre depois do toque: o ponto já contou, aqui só se detalha. */
export function PainelPonto({ salvo, placar, estadoAntes, porId, aoFechar }: {
  salvo: EventoSalvo; placar: string; estadoAntes: Estado; porId: Record<string, Jogadora>; aoFechar: () => void;
}) {
  const ev = salvo.ev;
  const [etapa, setEtapa] = useState<'principal' | 'ataque' | 'quem' | 'ataqueErro'>('principal');
  if (ev.tipo !== 'ponto') return null;
  const id = salvo.id!;
  const salvar = (patch: Record<string, unknown>, fechar: boolean, prox?: typeof etapa) => {
    detalharEvento(id, patch as never);
    if (fechar) aoFechar(); else if (prox) setEtapa(prox);
  };
  const nossoLado = ev.lado === 'nos';
  const j = ev.jogadora ? porId[ev.jogadora] : null;
  const servidor = estadoAntes.saque === 'nos' ? estadoAntes.quadra[0] : null;
  const quadra = estadoAntes.quadra;

  const OpcoesAtaque = ({ aoEscolher }: { aoEscolher: (t: string) => void }) => (
    <div className="grade" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
      {TIPOS_ATAQUE.map((t) => (
        <button key={t.tipo} className="btn" style={{ minHeight: 72, flexDirection: 'column', gap: 2 }} onClick={() => aoEscolher(t.tipo)}>
          <span style={{ fontSize: 17, fontWeight: 700 }}>{t.tipo}</span><span className="sub">{t.dica}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="fundo-modal" role="dialog" aria-modal="true" aria-label="Detalhe do ponto">
      <div className="painel">
        <div className="linha" style={{ alignItems: 'flex-start' }}>
          <div className="cresce">
            <div style={{ fontSize: 22, fontWeight: 700, color: nossoLado ? 'var(--laranja-texto)' : 'var(--azul-texto)' }}>
              {nossoLado ? `Ponto de #${j?.num ?? '–'} ${j?.nome ?? ''}` : 'Ponto do adversário' + (ev.adversaria ? ' · #' + ev.adversaria : '')}
            </div>
            <div className="sub">Já contado · {placar}. {nossoLado ? 'O que foi?' : 'Como saiu o ponto?'}</div>
          </div>
          <button className="btn" onClick={aoFechar}>Pular</button>
        </div>

        {nossoLado && etapa === 'principal' && (
          <div className="grade" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            {([['ataque', 'Ataque'], ['bloqueio', 'Bloqueio'], ['saque', 'Saque (ace)'], ['outro', 'Outro']] as [Fundamento, string][]).map(([f, l]) => (
              <button key={f} className="chip" aria-pressed={ev.fundamento === f} style={{ minHeight: 72, fontSize: 16 }}
                disabled={f === 'saque' && ev.jogadora !== servidor}
                onClick={() => (f === 'ataque' ? salvar({ fundamento: f }, false, 'ataque') : salvar({ fundamento: f, ataque: undefined }, true))}>{l}</button>
            ))}
          </div>
        )}
        {nossoLado && etapa === 'principal' && ev.jogadora !== servidor && <span className="sub">Ace só para quem está sacando.</span>}
        {nossoLado && etapa === 'ataque' && (<><strong>Qual ataque?</strong><OpcoesAtaque aoEscolher={(t) => salvar({ ataque: t }, true)} /></>)}

        {!nossoLado && etapa === 'principal' && (
          <div className="grade" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {MOTIVOS.map((m) => (
              <button key={m.motivo} className="chip" aria-pressed={ev.motivo === m.motivo} style={{ minHeight: 68, fontSize: 15 }}
                disabled={m.motivo === 'erroSaque' && !servidor}
                onClick={() => {
                  if (!m.precisaJogadora) return salvar({ motivo: m.motivo, jogadora: undefined, ataque: undefined }, true);
                  if (m.motivo === 'erroSaque' && servidor) return salvar({ motivo: m.motivo, jogadora: servidor }, true);
                  salvar({ motivo: m.motivo as Motivo, jogadora: undefined }, false, 'quem');
                }}>{m.label}</button>
            ))}
          </div>
        )}
        {!nossoLado && etapa === 'quem' && (
          <>
            <strong>De quem foi?</strong>
            <div className="grade" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              {quadra.filter((q) => !(ev.motivo === 'erroAtaque' || ev.motivo === 'ataqueBloqueado') || porId[q]?.funcao !== 'Líbero').map((q) => (
                <button key={q} className="btn" style={{ minHeight: 64, flexDirection: 'column', gap: 0 }}
                  onClick={() => salvar({ jogadora: q }, !(ev.motivo === 'erroAtaque' || ev.motivo === 'ataqueBloqueado'), 'ataqueErro')}>
                  <span style={{ fontWeight: 700 }}>#{porId[q]?.num ?? '–'} {porId[q]?.nome}</span><span className="sub">{porId[q]?.funcao}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {!nossoLado && etapa === 'ataqueErro' && (<><strong>Qual ataque? (opcional)</strong><OpcoesAtaque aoEscolher={(t) => salvar({ ataque: t }, true)} /></>)}
      </div>
    </div>
  );
}
