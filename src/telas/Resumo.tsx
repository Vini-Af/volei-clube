import { Link, useParams } from 'react-router-dom';
import { linhaDe, useJogo } from '../db/hooks';
import { destaquesAtaque, errosDe, pct, pontosDe, totaisTime } from '../domain/estatisticas';
import type { Jogadora } from '../domain/tipos';
import { Icone, Topo } from '../ui/comum';

export function Resumo() {
  const { id } = useParams();
  const { dados, carregando, porId } = useJogo(id);
  if (carregando) return <main className="tela"><span className="sub">Carregando…</span></main>;
  if (!dados) return <main className="tela"><Topo voltar="/" titulo="Jogo não encontrado" /></main>;
  const { jogo, d, linhas } = dados;
  const e = d.estado;
  const sets = e.parciais;
  const totalNos = sets.reduce((a, p) => a + p.nos, 0) + (e.encerrado ? 0 : e.nos);
  const tot = totaisTime(linhas);
  const pf = d.stats.pontosPorFundamento;
  const ids = Object.keys(linhas).filter((x) => porId[x]);
  const ranking = ids.map((jid) => ({ jid, l: linhaDe(linhas, jid) })).map((r) => ({ ...r, pts: pontosDe(r.l), saldo: pontosDe(r.l) - errosDe(r.l) }))
    .filter((r) => r.pts > 0).sort((a, b) => b.pts - a.pts || b.saldo - a.saldo);
  const mvp = ranking[0];
  const topo = Math.max(1, ...ranking.map((r) => r.pts));
  const ataque = destaquesAtaque(d.stats.tiposAtaque);
  const vitoria = e.setsNos > e.setsEles;
  const origem = [
    ['Ataque', pf.ataque, 'var(--laranja)'], ['Bloqueio', pf.bloqueio, 'var(--laranja-texto)'], ['Saque (ace)', pf.saque, '#FDE68A'],
    ['Outros', pf.outro, '#A8866A'], ['Erros do adversário', pf.erroDelas, '#475569']
  ] as const;
  const somaOrigem = origem.reduce((a, o) => a + o[1], 0);

  // pontos de atenção calculados, nada escrito à mão
  const atencao: { tag: string; txt: string; bom: boolean }[] = [];
  if (ataque.melhor) atencao.push({ tag: 'EXPLORAR', bom: true, txt: `${ataque.melhor.tipo}: ${ataque.melhor.p} pontos e ${ataque.melhor.e} erros (${pct(ataque.melhor.p, ataque.melhor.tot)}).` });
  if (ataque.pior) atencao.push({ tag: 'MELHORAR', bom: false, txt: `${ataque.pior.tipo}: ${ataque.pior.p} pontos e ${ataque.pior.e} erros (${pct(ataque.pior.p, ataque.pior.tot)}).` });
  const passes = ids.map((jid) => ({ jid, r: linhaDe(linhas, jid).rec })).map((x) => ({ ...x, tot: x.r.A + x.r.B + x.r.C + x.r.E, ab: x.r.A + x.r.B })).filter((x) => x.tot >= 8);
  const piorPasse = passes.sort((a, b) => a.ab / a.tot - b.ab / b.tot)[0];
  if (piorPasse && tot.passeAB !== '—' && piorPasse.ab / piorPasse.tot < parseInt(tot.passeAB) / 100) atencao.push({ tag: 'RECEPÇÃO', bom: false, txt: `${porId[piorPasse.jid].nome}: ${pct(piorPasse.ab, piorPasse.tot)} A+B, abaixo dos ${tot.passeAB} do time.` });
  if (tot.errosSaque > tot.aces) atencao.push({ tag: 'SAQUE', bom: false, txt: `${tot.errosSaque} erros de saque contra ${tot.aces} aces.` });
  if (!atencao.length) atencao.push({ tag: 'DADOS', bom: true, txt: 'Detalhe os pontos (tipo de ataque, motivo do erro) para ver sugestões aqui.' });

  const compartilhar = () => gerarImagem({ adv: jogo.adversario, nos: e.setsNos, eles: e.setsEles, parciais: sets, mvp: mvp ? porId[mvp.jid] : null, mvpPts: mvp?.pts || 0, passe: tot.passeAB, ataque: tot.aprovAtaque, blq: tot.bloqueios, data: jogo.data });

  return (
    <main className="tela">
      <Topo voltar="/" titulo={e.encerrado ? 'Fim de jogo' : 'Resumo parcial'} sub={`${new Date(jogo.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${jogo.local ? ' · ' + jogo.local : ''} · ${jogo.formato.nome}`}>
        <Link className="btn" to={`/jogo/${jogo.id}/planilha`}>Ver planilha</Link>
        {!e.encerrado && <Link className="btn" to={`/jogo/${jogo.id}`}>Voltar ao jogo</Link>}
        <button className="btn btn-primario" onClick={compartilhar}><Icone nome="compartilhar" /> Compartilhar</button>
      </Topo>

      <section className="card" style={{ alignItems: 'center' }}>
        {e.encerrado && <span className="pilula" style={{ background: vitoria ? 'var(--laranja)' : 'var(--azul)', color: vitoria ? 'var(--sobre-laranja)' : '#06122A', letterSpacing: '.14em', padding: '5px 14px' }}>{vitoria ? 'VITÓRIA' : 'DERROTA'}</span>}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'center', gap: 24, width: '100%' }}>
          <strong style={{ textAlign: 'right', fontSize: 20, color: 'var(--laranja-texto)' }}>Nosso time</strong>
          <span className="num" style={{ fontSize: 88, lineHeight: 0.9 }}>{e.setsNos} <span style={{ color: '#475569' }}>×</span> {e.setsEles}</span>
          <strong style={{ fontSize: 20, color: 'var(--azul-texto)' }}>{jogo.adversario}</strong>
        </div>
        <div className="linha" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          {sets.map((p, i) => <span key={i} className="pilula" style={{ background: 'var(--sup2)', border: '1px solid ' + (p.nos > p.eles ? 'var(--laranja-escuro)' : 'var(--azul-escuro)'), fontSize: 15, padding: '6px 12px' }}>{i + 1 + e.parciaisDesconhecidas}º · {p.nos}–{p.eles}</span>)}
        </div>
        {e.parciaisDesconhecidas > 0 && <span className="sub">Marcação começou no {e.parciaisDesconhecidas + 1}º set: estatísticas valem a partir dele.</span>}
      </section>

      <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <section className="card" style={{ flexDirection: 'row', alignItems: 'center', background: 'var(--laranja-fundo)', borderColor: 'var(--laranja)' }}>
          {mvp ? (<>
            <span className="num" style={{ width: 72, height: 72, borderRadius: 999, background: 'var(--laranja)', color: 'var(--sobre-laranja)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, flexShrink: 0 }}>{porId[mvp.jid].num ?? '–'}</span>
            <div><div className="sub" style={{ color: 'var(--laranja-texto)', fontWeight: 800, letterSpacing: '.12em' }}>DESTAQUE</div><strong style={{ fontSize: 20 }}>{porId[mvp.jid].nome} · {mvp.pts} {mvp.pts === 1 ? 'ponto' : 'pontos'}</strong><div className="sub">{mvp.l.atq.pts} de ataque · {mvp.l.blq.pts} de bloqueio · {mvp.l.saq.ace} aces</div></div>
          </>) : <span className="sub">Sem pontos por jogadora marcados.</span>}
        </section>
        <div className="grade" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
          {[['Aprov. ataque', tot.aprovAtaque], ['Passe A+B', tot.passeAB], ['Bloqueios', tot.bloqueios], ['Aces', tot.aces], ['Erros de saque', tot.errosSaque], ['Pontos dados', d.stats.pontosDados]].map(([l, v]) => (
            <div key={l} className="card" style={{ padding: '10px 12px', gap: 0 }}><span className="sub">{l}</span><span className="num" style={{ fontSize: 26 }}>{v}</span></div>
          ))}
        </div>
      </div>

      <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <section className="card">
          <strong style={{ fontSize: 16 }}>Pontos por set</strong>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 18, height: 160, borderBottom: '1px solid var(--borda)', justifyContent: 'center' }}>
            {sets.map((p, i) => {
              const m = Math.max(25, ...sets.map((s) => Math.max(s.nos, s.eles)));
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 140 }}>
                    <div style={{ width: 24, height: (p.nos / m) * 140, background: 'var(--laranja)', borderRadius: '6px 6px 0 0', fontSize: 11, fontWeight: 700, color: 'var(--sobre-laranja)', textAlign: 'center' }}>{p.nos}</div>
                    <div style={{ width: 24, height: (p.eles / m) * 140, background: 'var(--azul)', borderRadius: '6px 6px 0 0', fontSize: 11, fontWeight: 700, color: '#06122A', textAlign: 'center' }}>{p.eles}</div>
                  </div>
                </div>
              );
            })}
            {sets.length === 0 && <span className="sub" style={{ alignSelf: 'center' }}>Nenhum set encerrado ainda.</span>}
          </div>
          <span className="sub">Laranja: nós · azul: {jogo.adversario}</span>
        </section>
        <section className="card">
          <strong style={{ fontSize: 16 }}>De onde vieram nossos {somaOrigem} pontos</strong>
          <div style={{ display: 'flex', height: 34, borderRadius: 8, overflow: 'hidden', gap: 2, background: 'var(--sup2)' }}>
            {origem.map(([l, v, c]) => v > 0 && <div key={l} style={{ width: (v / Math.max(1, somaOrigem)) * 100 + '%', background: c }} />)}
          </div>
          {origem.map(([l, v, c]) => (
            <div key={l} className="linha" style={{ fontSize: 14 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: c }} /><span className="cresce">{l}</span><span className="num" style={{ fontSize: 20 }}>{v}</span><span className="sub" style={{ width: 44, textAlign: 'right' }}>{pct(v, somaOrigem)}</span></div>
          ))}
          {somaOrigem !== totalNos && <span className="sub">{totalNos - somaOrigem} {totalNos - somaOrigem === 1 ? 'ponto veio' : 'pontos vieram'} de placar ajustado à mão, sem detalhe de quem fez.</span>}
        </section>
        <section className="card">
          <strong style={{ fontSize: 16 }}>Quem pontuou</strong>
          {ranking.map((r) => (
            <div key={r.jid} style={{ display: 'grid', gridTemplateColumns: '26px 80px minmax(0,1fr) 30px', alignItems: 'center', gap: 8 }}>
              <span className="num" style={{ fontSize: 18, color: 'var(--laranja-texto)' }}>{porId[r.jid].num ?? '–'}</span><strong style={{ fontSize: 14 }}>{porId[r.jid].nome}</strong>
              <div style={{ display: 'flex', height: 16, borderRadius: 5, overflow: 'hidden', background: 'var(--sup2)' }}>
                <div style={{ width: (r.l.atq.pts / topo) * 100 + '%', background: 'var(--laranja)' }} />
                <div style={{ width: (r.l.blq.pts / topo) * 100 + '%', background: 'var(--laranja-texto)' }} />
                <div style={{ width: (r.l.saq.ace / topo) * 100 + '%', background: '#FDE68A' }} />
                <div style={{ width: (r.l.extra / topo) * 100 + '%', background: '#A8866A' }} />
              </div>
              <span className="num" style={{ fontSize: 20, textAlign: 'right' }}>{r.pts}</span>
            </div>
          ))}
          {ranking.length === 0 && <span className="sub">Nenhum ponto por jogadora.</span>}
        </section>
        <section className="card">
          <strong style={{ fontSize: 16 }}>Para o próximo treino</strong>
          {atencao.map((t) => (
            <div key={t.tag} className="linha" style={{ alignItems: 'flex-start', padding: '10px 12px', borderRadius: 12, background: 'var(--sup2)', border: '1px solid ' + (t.bom ? 'var(--laranja-escuro)' : 'var(--azul-escuro)') }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', color: t.bom ? 'var(--laranja-texto)' : 'var(--azul-texto)', width: 74, flexShrink: 0, paddingTop: 2 }}>{t.tag}</span>
              <span style={{ fontSize: 14 }}>{t.txt}</span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}

/** Gera a imagem no formato story e abre o compartilhamento do aparelho (ou baixa). */
async function gerarImagem(r: { adv: string; nos: number; eles: number; parciais: { nos: number; eles: number }[]; mvp: Jogadora | null; mvpPts: number; passe: string; ataque: string; blq: number; data: string }) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d')!;
  try { await document.fonts.load('800 100px "Barlow Condensed"'); } catch { /* usa a fonte do sistema */ }
  const cond = (px: number) => `800 ${px}px "Barlow Condensed", sans-serif`;
  const sans = (px: number, p = 700) => `${p} ${px}px Inter, sans-serif`;
  g.fillStyle = '#0A0F1A'; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = '#121A2B'; g.beginPath(); g.roundRect(80, 160, 920, 1600, 48); g.fill();
  g.textAlign = 'center';
  g.fillStyle = '#9FB0C8'; g.font = sans(34); g.fillText('NOSSO TIME · VÔLEI', 540, 280);
  const vit = r.nos > r.eles;
  g.fillStyle = vit ? '#FB923C' : '#60A5FA'; g.beginPath(); g.roundRect(390, 330, 300, 76, 38); g.fill();
  g.fillStyle = '#0A0F1A'; g.font = sans(36, 800); g.fillText(vit ? 'VITÓRIA' : 'DERROTA', 540, 382);
  g.fillStyle = '#F1F5F9'; g.font = cond(300); g.fillText(`${r.nos} × ${r.eles}`, 540, 720);
  g.fillStyle = '#93C5FD'; g.font = sans(52, 600); g.fillText('contra ' + r.adv, 540, 820);
  g.fillStyle = '#CBD5E1'; g.font = sans(40, 600); g.fillText(r.parciais.map((p) => `${p.nos}–${p.eles}`).join('   '), 540, 920);
  if (r.mvp) {
    g.fillStyle = '#24170E'; g.strokeStyle = '#FB923C'; g.lineWidth = 4; g.beginPath(); g.roundRect(160, 1000, 760, 220, 32); g.fill(); g.stroke();
    g.fillStyle = '#FDBA74'; g.font = sans(30, 800); g.fillText('DESTAQUE', 540, 1066);
    g.fillStyle = '#F1F5F9'; g.font = sans(58, 800); g.fillText(`#${r.mvp.num ?? '–'} ${r.mvp.nome} · ${r.mvpPts} pts`, 540, 1160);
  }
  [[r.ataque, 'ataque'], [r.passe, 'passe A+B'], [String(r.blq), 'bloqueios']].forEach(([v, l], i) => {
    const x = 270 + i * 270;
    g.fillStyle = '#F1F5F9'; g.font = cond(110); g.fillText(v, x, 1420);
    g.fillStyle = '#9FB0C8'; g.font = sans(32, 600); g.fillText(l, x, 1470);
  });
  g.fillStyle = '#64748B'; g.font = sans(30, 500); g.fillText(new Date(r.data + 'T12:00').toLocaleDateString('pt-BR'), 540, 1680);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), 'image/png'));
  const arq = new File([blob], 'resultado-volei.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare && nav.canShare({ files: [arq] })) {
    try { await nav.share({ files: [arq], title: 'Resultado do jogo' }); return; } catch { /* cancelado */ return; }
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = arq.name; a.click(); URL.revokeObjectURL(url);
}
