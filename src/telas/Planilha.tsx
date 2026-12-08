import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { db } from '../db/banco';
import { calcularJogo, linhaDe, useJogo } from '../db/hooks';
import { ajustarPara, CATEGORIAS, chaveAjuste, decimal, destaquesAtaque, errosDe, pct, pontosDe, somenteNumero, totaisTime } from '../domain/estatisticas';
import { linhaVazia } from '../domain/partida';
import { Segmentado, Topo } from '../ui/comum';
import { descrever } from './Jogo';
import { PainelPonto } from './jogo/PainelPonto';

export function Planilha() {
  const { id } = useParams();
  const { dados, carregando, porId } = useJogo(id);
  const [aba, setAba] = useState<'est' | 'lance'>('est');
  const [corrigir, setCorrigir] = useState<number | null>(null);

  const antes = useMemo(() => {
    if (!dados || corrigir === null) return null;
    const idx = dados.eventos.findIndex((x) => x.id === corrigir);
    if (idx < 0) return null;
    return { salvo: dados.eventos[idx], placar: `${dados.d.porEvento[idx].nos}–${dados.d.porEvento[idx].eles}`, e: calcularJogo(dados.jogo, dados.eventos.slice(0, idx), porId).d.estado };
  }, [dados, corrigir, porId]);

  if (carregando) return <main className="tela"><span className="sub">Carregando…</span></main>;
  if (!dados) return <main className="tela"><Topo voltar="/" titulo="Jogo não encontrado" /></main>;
  const { jogo, d, linhas, eventos } = dados;
  const e = d.estado;
  const ids = Array.from(new Set([...Object.keys(d.stats.setsJogados), ...Object.keys(linhas)])).filter((x) => porId[x])
    .sort((a, b) => (porId[a].num ?? 999) - (porId[b].num ?? 999));
  const tot = totaisTime(linhas);
  const ataque = destaquesAtaque(d.stats.tiposAtaque);
  const maxTipo = Math.max(1, ...ataque.lista.map((t) => t.tot));

  const editar = (cat: (typeof CATEGORIAS)[number]['id'], jid: string, campo: string, texto: string) => {
    const auto = ((d.stats.porJogadora[jid] || linhaVazia())[cat] as Record<string, number>)[campo];
    db.jogos.update(jogo.id, { ajustes: ajustarPara(jogo.ajustes, auto, cat, jid, campo, somenteNumero(texto)) });
  };

  const Nome = ({ jid }: { jid: string }) => (
    <div className="linha" style={{ gap: 6, padding: '0 4px', whiteSpace: 'nowrap' }}>
      <span className="num" style={{ fontSize: 19, color: 'var(--laranja-texto)', width: 24 }}>{porId[jid].num ?? '–'}</span><strong>{porId[jid].nome}</strong>
    </div>
  );

  return (
    <main className="tela">
      <Topo voltar={`/jogo/${jogo.id}`} titulo="Planilha do jogo" sub={`vs ${jogo.adversario} · ${e.encerrado ? 'encerrado' : e.set + 'º set'} · ${e.nos}–${e.eles} · sets ${e.setsNos}–${e.setsEles}`} />

      <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        {[['Passe A+B', tot.passeAB, true], ['Aproveitamento de ataque', tot.aprovAtaque, true], ['Aces', tot.aces, false], ['Erros de saque', tot.errosSaque, false]].map(([l, v, cor]) => (
          <div key={l as string} className="card" style={{ gap: 2 }}><span className="sub">{l}</span><span className="num" style={{ fontSize: 34, color: cor ? 'var(--laranja-texto)' : undefined }}>{v}</span></div>
        ))}
      </div>

      <Segmentado rotulo="Visão" valor={aba} aoMudar={setAba} opcoes={[['est', 'Estatísticas'], ['lance', 'Lance a lance']]} />

      {aba === 'est' && (
        <>
          <span className="sub">Toque num número e digite o valor certo (só aceita números). Borda tracejada = ajustado à mão. As colunas azuis são os indicadores e se recalculam sozinhas.</span>

          <section className="card">
            <div className="linha" style={{ alignItems: 'baseline' }}><h2>Resumo por jogadora</h2><span className="sub">soma de todas as categorias</span></div>
            <div className="rolagem-x"><div style={{ minWidth: 640 }}>
              <div className="tab-linha tab-cab" style={{ gridTemplateColumns: '140px repeat(7, minmax(0,1fr))' }}>
                <div style={{ textAlign: 'left' }}>Jogadora</div>
                {['Pontos', 'Pts/set', 'Aprov. ataque', 'Passe A+B', 'Ace', 'Erros', 'Saldo'].map((h) => <div key={h} className="kpi">{h}</div>)}
              </div>
              {ids.map((jid) => {
                const l = linhaDe(linhas, jid); const sets = d.stats.setsJogados[jid] || 0;
                const p = pontosDe(l), er = errosDe(l), saldo = p - er;
                const ta = l.atq.pts + l.atq.err + l.atq.bloq + l.atq.cont, tr = l.rec.A + l.rec.B + l.rec.C + l.rec.E;
                return (
                  <div key={jid} className="tab-linha" style={{ gridTemplateColumns: '140px repeat(7, minmax(0,1fr))' }}>
                    <Nome jid={jid} />
                    <div className="kpi num" style={{ fontSize: 20, color: '#fff' }}>{p}</div>
                    <div className="kpi">{sets ? decimal(p / sets) : '—'}</div>
                    <div className="kpi">{pct(l.atq.pts, ta)}</div>
                    <div className="kpi">{pct(l.rec.A + l.rec.B, tr)}</div>
                    <div className="kpi">{l.saq.ace}</div>
                    <div className="kpi">{er}</div>
                    <div className="kpi" style={{ color: saldo >= 0 ? 'var(--laranja-texto)' : 'var(--azul-texto)' }}>{(saldo > 0 ? '+' : saldo < 0 ? '−' : '') + Math.abs(saldo)}</div>
                  </div>
                );
              })}
            </div></div>
          </section>

          {CATEGORIAS.map((c) => {
            const mostra = ids.filter((jid) => c.mostra(porId[jid].funcao, linhaDe(linhas, jid)[c.id] as unknown as Record<string, number>));
            const grid = `140px repeat(${c.campos.length}, minmax(62px,1fr)) repeat(${c.kpis.length}, minmax(0,1fr))`;
            return (
              <section key={c.id} className="card">
                <div className="linha" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}><h2>{c.titulo}</h2><span className="sub">{c.desc}</span></div>
                <div className="rolagem-x"><div style={{ minWidth: 640 }}>
                  <div className="tab-linha tab-cab" style={{ gridTemplateColumns: grid }}>
                    <div style={{ textAlign: 'left' }}>Jogadora</div>
                    {c.campos.map(([, h]) => <div key={h}>{h}</div>)}
                    {c.kpis.map(([h]) => <div key={h} className="kpi">{h}</div>)}
                  </div>
                  {mostra.length === 0 && <div className="sub" style={{ padding: 12 }}>Ninguém com números nesta categoria ainda.</div>}
                  {mostra.map((jid) => {
                    const v = linhaDe(linhas, jid)[c.id] as unknown as Record<string, number>;
                    return (
                      <div key={jid} className="tab-linha" style={{ gridTemplateColumns: grid }}>
                        <Nome jid={jid} />
                        {c.campos.map(([campo, h]) => (
                          <div key={campo} style={{ display: 'flex', justifyContent: 'center', padding: '4px 2px' }}>
                            <input className={'celula' + (jogo.ajustes[chaveAjuste(c.id, jid, campo)] ? ' ajustada' : '')} inputMode="numeric" pattern="[0-9]*" maxLength={3}
                              aria-label={`${c.titulo} · ${h} de ${porId[jid].nome}`} value={v[campo]} onFocus={(ev) => ev.target.select()} onChange={(ev) => editar(c.id, jid, campo, ev.target.value)} />
                          </div>
                        ))}
                        {c.kpis.map(([h, f]) => <div key={h} className="kpi">{f(v, d.stats.setsJogados[jid] || 0)}</div>)}
                      </div>
                    );
                  })}
                </div></div>

                {c.id === 'atq' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6 }}>
                    <strong>Por tipo de ataque</strong>
                    <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                      <div className="aviso"><div className="sub" style={{ color: 'var(--laranja-texto)', fontWeight: 800 }}>EXPLORAR MAIS</div><strong>{ataque.melhor ? `${ataque.melhor.tipo} · ${pct(ataque.melhor.p, ataque.melhor.tot)}` : 'Faltam dados'}</strong>{ataque.melhor && <div className="sub">{ataque.melhor.p} pontos e {ataque.melhor.e} erros</div>}</div>
                      <div className="aviso aviso-azul"><div className="sub" style={{ color: 'var(--azul-texto)', fontWeight: 800 }}>PRECISA MELHORAR</div><strong>{ataque.pior ? `${ataque.pior.tipo} · ${pct(ataque.pior.p, ataque.pior.tot)}` : 'Faltam dados'}</strong>{ataque.pior && <div className="sub">{ataque.pior.p} pontos e {ataque.pior.e} erros</div>}</div>
                    </div>
                    {ataque.lista.map((t) => (
                      <div key={t.tipo} style={{ display: 'grid', gridTemplateColumns: '80px minmax(0,1fr) 130px', alignItems: 'center', gap: 10 }}>
                        <strong>{t.tipo}</strong>
                        <div style={{ display: 'flex', height: 20, borderRadius: 6, overflow: 'hidden', background: 'var(--sup2)' }}>
                          <div style={{ width: (t.p / maxTipo) * 100 + '%', background: 'var(--laranja)' }} />
                          <div style={{ width: (t.e / maxTipo) * 100 + '%', background: '#475569' }} />
                        </div>
                        <span className="sub" style={{ textAlign: 'right' }}><strong style={{ color: 'var(--texto)' }}>{pct(t.p, t.tot)}</strong> · {t.p} pts / {t.e} err</span>
                      </div>
                    ))}
                    <span className="sub">Laranja = pontos · cinza = erros e bloqueados · tipos com menos de 3 ações não entram nos destaques.</span>
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}

      {aba === 'lance' && (
        <section className="card">
          {eventos.slice().reverse().map((x) => {
            const i = eventos.indexOf(x);
            const p = d.porEvento[i];
            const ponto = x.ev.tipo === 'ponto';
            return (
              <div key={x.id} className="tab-linha" style={{ gridTemplateColumns: '44px 56px 90px minmax(0,1fr) auto', alignItems: 'center', minHeight: 50 }}>
                <span className="sub">{i + 1}</span>
                <span className="sub">{p.set}º set</span>
                <span className="num" style={{ fontSize: 20 }}>{p.nos}–{p.eles}</span>
                <span style={{ color: ponto ? (x.ev.tipo === 'ponto' && x.ev.lado === 'nos' ? 'var(--laranja-texto)' : 'var(--azul-texto)') : 'var(--suave)' }}>{descrever(x.ev, porId, jogo.adversario)}</span>
                {ponto && jogo.modo !== 'placar' ? <button className="btn" style={{ minHeight: 40 }} onClick={() => setCorrigir(x.id!)}>Corrigir</button> : <span />}
              </div>
            );
          })}
        </section>
      )}

      {antes && <PainelPonto key={antes.salvo.id} salvo={antes.salvo} placar={antes.placar} estadoAntes={antes.e} porId={porId} aoFechar={() => setCorrigir(null)} />}
    </main>
  );
}
