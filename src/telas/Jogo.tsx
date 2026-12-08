import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adicionarEvento, db, desfazerUltimo } from '../db/banco';
import { calcularJogo, linhaDe, useJogadoras, useJogo } from '../db/hooks';
import { pontosDe } from '../domain/estatisticas';
import { deveGirar, rodizioAtual } from '../domain/partida';
import type { Evento, Jogadora } from '../domain/tipos';
import { Icone, Interruptor, Topo } from '../ui/comum';
import { ModalAjuste, ModalSubstituicao, PainelInicioSet } from './jogo/Modais';
import { PainelPonto } from './jogo/PainelPonto';

/** Mantém a tela acesa durante o jogo (quando o navegador permite). */
function useTelaAcesa() {
  useEffect(() => {
    let trava: { release: () => Promise<void> } | null = null;
    const pedir = () => (navigator as any).wakeLock?.request('screen').then((t: any) => { trava = t; }).catch(() => undefined);
    pedir();
    const voltar = () => document.visibilityState === 'visible' && pedir();
    document.addEventListener('visibilitychange', voltar);
    return () => { document.removeEventListener('visibilitychange', voltar); trava?.release().catch(() => undefined); };
  }, []);
}

export function Jogo() {
  const { id } = useParams();
  const { dados, carregando, porId } = useJogo(id);
  const { lista } = useJogadoras();
  const [painel, setPainel] = useState<number | null>(null);
  const [modal, setModal] = useState<'sub' | 'ajuste' | 'fim' | null>(null);
  const [numAdv, setNumAdv] = useState('');
  useTelaAcesa();

  // estado antes do evento detalhado (para saber quem sacava, quem estava em quadra)
  const antes = useMemo(() => {
    if (!dados || painel === null) return null;
    const idx = dados.eventos.findIndex((x) => x.id === painel);
    if (idx < 0) return null;
    return { salvo: dados.eventos[idx], placar: `${dados.d.porEvento[idx].nos}–${dados.d.porEvento[idx].eles}`, e: calcularJogo(dados.jogo, dados.eventos.slice(0, idx), porId).d.estado };
  }, [dados, painel, porId]);

  if (carregando) return <main className="tela"><span className="sub">Carregando…</span></main>;
  if (!dados) return <main className="tela"><Topo voltar="/" titulo="Jogo não encontrado" /></main>;

  const { jogo, d, eventos, linhas } = dados;
  const e = d.estado;
  const praia = jogo.modalidade === 'praia';
  const so = jogo.modo === 'placar';
  const bloqueado = e.aguardandoInicio || e.encerrado;
  const nomeAdv = jogo.adversario || 'Adversário';

  const registrar = async (ev: Evento, detalhar: boolean) => {
    const novoId = await adicionarEvento(jogo.id, ev);
    if (detalhar && !so) setPainel(novoId as number);
  };
  const pontoNosso = (jogadora?: string) => registrar({ tipo: 'ponto', lado: 'nos', jogadora, fundamento: jogadora ? undefined : 'erroDelas', gira: deveGirar(e, jogo.rodizioAuto) }, !!jogadora);
  const pontoDelas = (adversaria?: number) => registrar({ tipo: 'ponto', lado: 'eles', adversaria, gira: false }, true);

  const pos = praia ? [[0, 1]] : [[3, 2, 1], [4, 5, 0]];
  const emQuadra = new Set(e.quadra);
  const banco = lista.filter((j) => j.situacao === 'Ativa' && j.modalidades.includes(jogo.modalidade) && !emQuadra.has(j.id) && j.id !== jogo.libero && j.id !== e.libero?.no);
  const advUsados = Array.from(new Set(eventos.map((x) => (x.ev.tipo === 'ponto' && x.ev.adversaria) || 0).filter(Boolean))).sort((a, b) => a - b);
  const recentes = eventos.slice(-5).reverse().map((x, k) => {
    const i = eventos.length - 1 - k;
    return { txt: descrever(x.ev, porId, nomeAdv), placar: `${d.porEvento[i].nos}–${d.porEvento[i].eles}`, lado: x.ev.tipo === 'ponto' ? x.ev.lado : null };
  }).filter((r) => r.txt);

  const Atleta = ({ idx }: { idx: number }) => {
    const jid = e.quadra[idx];
    const j: Jogadora | undefined = porId[jid];
    const saca = idx === 0 && e.saque === 'nos';
    const lib = e.libero?.id === jid;
    return (
      <button className={'atleta' + (saca ? ' saca' : '') + (lib ? ' libero' : '')} disabled={bloqueado || so} onClick={() => pontoNosso(jid)} aria-label={'Ponto para ' + (j?.nome ?? '')}>
        <span className="sub" style={{ color: saca ? 'var(--laranja-texto)' : undefined }}>{saca ? 'Sacando · ' : ''}{praia ? 'Jogadora ' + (idx + 1) : 'Posição ' + (idx + 1)}</span>
        <span className="num" style={{ fontSize: 42, lineHeight: 1 }}>{j?.num ?? '–'}</span>
        <strong style={{ fontSize: 15 }}>{j?.nome ?? '?'}</strong>
        <span className="linha" style={{ gap: 6 }}>
          <span className="pilula" style={{ background: 'var(--borda)', color: 'var(--claro)' }}>{lib ? 'Líbero' : j?.funcao}</span>
          {!so && <span className="pilula" style={{ background: '#3B2414', color: 'var(--laranja-texto)' }}>{pontosDe(linhaDe(linhas, jid))} pts</span>}
        </span>
      </button>
    );
  };

  return (
    <main className="tela">
      <Topo voltar="/" titulo={'Nosso time vs ' + nomeAdv} sub={<>{praia ? 'Praia' : 'Quadra'} · {jogo.formato.nome} · {jogo.modo === 'completo' ? 'Completo' : jogo.modo === 'rapido' ? 'Rápido' : 'Só placar'} · <span style={{ color: '#4ADE80' }}>salvo no aparelho</span></>}>
        <button className="btn" onClick={() => setModal('ajuste')}><Icone nome="ajuste" /> Ajustar placar</button>
        <Link className="btn btn-claro" to={`/jogo/${jogo.id}/planilha`}><Icone nome="planilha" /> Planilha</Link>
      </Topo>

      <section className="card" style={{ gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'center', gap: 8 }}>
          <div>
            <div className="linha" style={{ gap: 8, color: 'var(--laranja-texto)', fontWeight: 700 }}>NOSSO TIME {e.saque === 'nos' && !bloqueado && <span className="pilula" style={{ background: 'var(--laranja)', color: 'var(--sobre-laranja)' }}>SAQUE</span>}</div>
            <div className="num" style={{ fontSize: 'clamp(64px, 14vw, 108px)', lineHeight: 0.9 }} aria-label={'Nosso time ' + e.nos}>{e.nos}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <span className="sub" style={{ fontWeight: 700, letterSpacing: '.08em' }}>{e.encerrado ? 'FIM DE JOGO' : e.set + 'º SET'}</span>
            <span className="num" style={{ fontSize: 38 }}>{e.setsNos} <span style={{ color: '#64748B' }}>×</span> {e.setsEles}</span>
            <div className="linha" style={{ gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
              {e.parciais.map((p, i) => <span key={i} className="pilula" style={{ background: 'var(--sup2)', color: 'var(--claro)' }}>{p.nos}–{p.eles}</span>)}
            </div>
            {e.parciaisDesconhecidas > 0 && <span className="sub" style={{ fontSize: 11 }}>marcação iniciada no meio</span>}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="linha" style={{ gap: 8, justifyContent: 'flex-end', color: 'var(--azul-texto)', fontWeight: 700 }}>{e.saque === 'eles' && !bloqueado && <span className="pilula" style={{ background: 'var(--azul)', color: '#06122A' }}>SAQUE</span>}{nomeAdv.toUpperCase()}</div>
            <div className="num" style={{ fontSize: 'clamp(64px, 14vw, 108px)', lineHeight: 0.9 }} aria-label={nomeAdv + ' ' + e.eles}>{e.eles}</div>
          </div>
        </div>
        <div className="linha sub" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--borda)', paddingTop: 10, flexWrap: 'wrap' }}>
          <span>Tempos: <strong style={{ color: 'var(--texto)' }}>{e.tempos.nos} de {jogo.formato.tempos}</strong> · delas {e.tempos.eles}</span>
          {!praia && <span>Substituições: <strong style={{ color: 'var(--texto)' }}>{e.subs.length} de {jogo.formato.substituicoes}</strong></span>}
          <span>Rodízio {rodizioAtual(e)}</span>
        </div>
      </section>

      {d.fimSetPendente && (
        <div className="aviso linha" role="alert" style={{ flexWrap: 'wrap' }}>
          <strong className="cresce">Fim do {e.set}º set · {e.nos}–{e.eles} {e.nos > e.eles ? 'para o nosso time' : 'para ' + nomeAdv}</strong>
          <button className="btn" onClick={() => desfazerUltimo(jogo.id)}>Foi engano</button>
          <button className="btn btn-primario" onClick={() => adicionarEvento(jogo.id, { tipo: 'fimSet' })}>Encerrar set</button>
        </div>
      )}
      {d.trocarLado && !d.fimSetPendente && <div className="aviso aviso-azul" role="status"><strong>Trocar de lado</strong> · {e.nos + e.eles} pontos somados</div>}
      {e.encerrado && (
        <div className="aviso linha"><strong className="cresce">Jogo encerrado · {e.setsNos} × {e.setsEles}</strong><Link className="btn btn-primario" to={`/jogo/${jogo.id}/resumo`}>Ver resumo</Link></div>
      )}
      {e.aguardandoInicio && !e.encerrado && <PainelInicioSet key={e.set} jogo={jogo} e={e} porId={porId} elenco={lista.filter((j) => j.situacao === 'Ativa' && j.modalidades.includes(jogo.modalidade))} />}

      {recentes.length > 0 && (
        <div className="linha" style={{ gap: 6, overflowX: 'auto', paddingBottom: 2 }} aria-label="Últimos lances">
          <span className="sub" style={{ fontWeight: 700, flexShrink: 0 }}>ÚLTIMOS</span>
          {recentes.map((r, i) => (
            <span key={i} className="pilula" style={{ flexShrink: 0, padding: '7px 10px', background: 'var(--sup)', border: '1px solid ' + (r.lado === 'nos' ? 'var(--laranja-escuro)' : r.lado === 'eles' ? 'var(--azul-escuro)' : 'var(--borda)'), color: '#E2E8F0', whiteSpace: 'nowrap' }}>{r.placar} · {r.txt}</span>
          ))}
        </div>
      )}

      {!e.aguardandoInicio && (
        <section className="card">
          <div className="linha" style={{ flexWrap: 'wrap' }}>
            <div className="cresce"><strong style={{ fontSize: 17 }}>Em quadra · rodízio {rodizioAtual(e)}</strong><div className="sub">{so ? 'Modo só placar: use os botões de ponto abaixo' : 'Toque na jogadora para marcar o ponto dela'}</div></div>
            {!praia && <Interruptor ligado={jogo.rodizioAuto} aoMudar={(v) => db.jogos.update(jogo.id, { rodizioAuto: v })}>Rodízio automático</Interruptor>}
            <button className="btn btn-icone" aria-label="Girar rodízio manualmente" disabled={bloqueado} onClick={() => registrar({ tipo: 'girar' }, false)}><Icone nome="girar" /></button>
            <Link className="btn btn-primario" to={`/prancheta?jogo=${jogo.id}`}><Icone nome="prancheta" /> Prancheta</Link>
          </div>
          <div className="quadra">
            <div className="rede">REDE</div>
            {pos.map((fileira, k) => (
              <div key={k} className={'fileira' + (k === 0 && !praia ? ' fileira-rede' : '')} style={{ gridTemplateColumns: `repeat(${fileira.length}, minmax(0, 1fr))` }}>
                {fileira.map((idx) => <Atleta key={idx} idx={idx} />)}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 140 }}><strong style={{ color: 'var(--azul-texto)' }}>Ponto {nomeAdv}</strong><div className="sub">{jogo.modo === 'completo' ? 'Toque no número de quem pontuou' : 'Só o total do time'}</div></div>
        {jogo.modo === 'completo' ? (
          <div className="linha cresce" style={{ flexWrap: 'wrap', gap: 8 }}>
            {advUsados.map((n) => <button key={n} className="btn num" disabled={bloqueado} style={{ width: 60, height: 60, fontSize: 26, borderColor: 'var(--azul)', background: 'var(--azul-fundo)', color: '#BFDBFE' }} onClick={() => pontoDelas(n)}>{n}</button>)}
            <input className="campo num" style={{ width: 90, fontSize: 22 }} inputMode="numeric" placeholder="nº" aria-label="Número da adversária" value={numAdv} onChange={(x) => setNumAdv(x.target.value.replace(/[^0-9]/g, '').slice(0, 2))} />
            <button className="btn btn-azul" disabled={bloqueado} onClick={() => { pontoDelas(numAdv ? Number(numAdv) : undefined); setNumAdv(''); }}>+1 {numAdv ? '#' + numAdv : 'sem número'}</button>
          </div>
        ) : (
          <button className="btn btn-azul btn-grande cresce" disabled={bloqueado} onClick={() => pontoDelas()}>+1 {nomeAdv}</button>
        )}
        <button className="btn" disabled={bloqueado} onClick={() => registrar({ tipo: 'tempo', lado: 'eles' }, false)}>Tempo delas</button>
      </section>

      {!praia && (
        <section className="card">
          <div className="linha"><strong className="cresce">Banco</strong><button className="btn" disabled={bloqueado} onClick={() => setModal('sub')}>Substituir · líbero</button></div>
          <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
            {jogo.libero && !emQuadra.has(jogo.libero) && <span className="chip" style={{ borderColor: 'var(--laranja)' }}>#{porId[jogo.libero]?.num ?? '–'} {porId[jogo.libero]?.nome} · Líbero</span>}
            {banco.map((j) => <span key={j.id} className="chip">#{j.num ?? '–'} {j.nome} · <span className="sub">{j.funcao}</span></span>)}
            {banco.length === 0 && !jogo.libero && <span className="sub">Ninguém no banco.</span>}
          </div>
        </section>
      )}

      <div className="grade" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', position: 'sticky', bottom: 'env(safe-area-inset-bottom)', background: 'var(--fundo)', paddingTop: 8 }}>
        <button className="btn btn-claro btn-grande" disabled={eventos.length <= 1} onClick={() => desfazerUltimo(jogo.id)}><Icone nome="desfazer" /> Desfazer <span className="pilula" style={{ background: 'var(--fundo)', color: 'var(--texto)' }}>{eventos.length - 1}</span></button>
        <button className="btn btn-contorno btn-grande" disabled={bloqueado} onClick={() => pontoNosso()}>+1 Nosso time</button>
        <button className="btn btn-grande" disabled={bloqueado || e.tempos.nos >= jogo.formato.tempos} onClick={() => registrar({ tipo: 'tempo', lado: 'nos' }, false)}><Icone nome="tempo" /> Pedir tempo</button>
        <button className="btn btn-grande" disabled={bloqueado} onClick={() => setModal('fim')}>Encerrar set</button>
      </div>

      {antes && <PainelPonto key={antes.salvo.id} salvo={antes.salvo} placar={antes.placar} estadoAntes={antes.e} porId={porId} aoFechar={() => setPainel(null)} />}
      {modal === 'sub' && <ModalSubstituicao jogo={jogo} e={e} porId={porId} banco={banco} aoFechar={() => setModal(null)} />}
      {modal === 'ajuste' && <ModalAjuste jogo={jogo} e={e} aoFechar={() => setModal(null)} />}
      {modal === 'fim' && (
        <div className="fundo-modal" role="dialog" aria-modal="true" aria-label="Encerrar set">
          <div className="janela">
            <strong style={{ fontSize: 20 }}>Encerrar o {e.set}º set em {e.nos}–{e.eles}?</strong>
            <span className="sub">{e.nos === e.eles ? 'Empatado: não dá para encerrar.' : 'Use quando o set terminar antes da regra (ex.: tempo de quadra acabou).'}</span>
            <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <button className="btn" onClick={() => setModal(null)}>Cancelar</button>
              <button className="btn btn-primario" disabled={e.nos === e.eles} onClick={async () => { await adicionarEvento(jogo.id, { tipo: 'fimSet' }); setModal(null); }}>Encerrar</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function descrever(ev: Evento, porId: Record<string, Jogadora>, adv: string): string {
  const nome = (id?: string) => (id ? porId[id]?.nome ?? '?' : '');
  switch (ev.tipo) {
    case 'ponto':
      if (ev.lado === 'nos') {
        if (!ev.jogadora) return 'Erro delas';
        const f = { ataque: 'Ataque', bloqueio: 'Bloqueio', saque: 'Ace', outro: 'Outro', erroDelas: 'Erro delas' }[ev.fundamento || 'outro'];
        return nome(ev.jogadora) + (ev.fundamento ? ' · ' + f : '') + (ev.ataque ? ' ' + ev.ataque : '');
      }
      {
        const m = { pontoDelas: 'Ponto delas', erroAtaque: 'Erro de ataque', ataqueBloqueado: 'Bloqueada', erroSaque: 'Erro de saque', erroRecepcao: 'Erro de recepção', outroErro: 'Erro nosso' }[ev.motivo || 'pontoDelas'];
        return adv + (ev.adversaria ? ' #' + ev.adversaria : '') + (ev.motivo ? ' · ' + m : '') + (ev.jogadora ? ' (' + nome(ev.jogadora) + ')' : '') + (ev.ataque ? ' ' + ev.ataque : '');
      }
    case 'girar': return 'Rodízio girado';
    case 'substituicao': return nome(ev.entra) + ' entrou por ' + nome(ev.sai);
    case 'liberoEntra': return 'Líbero entrou por ' + nome(ev.no);
    case 'liberoSai': return 'Líbero saiu';
    case 'tempo': return ev.lado === 'nos' ? 'Nosso tempo' : 'Tempo delas';
    case 'fimSet': return 'Fim de set';
    case 'ajuste': return 'Placar ajustado';
    case 'corrigirEscalacao': return 'Escalação corrigida';
    case 'inicioSet': return 'Início do set';
  }
}
