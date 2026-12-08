import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db, eventosDoJogo } from '../db/banco';
import { calcularJogo, useJogadoras } from '../db/hooks';
import { avaliar, formula, SIGLA } from '../domain/cartas';
import { decimal, pct, pontosDe, somarLinhas } from '../domain/estatisticas';
import { linhaVazia, type LinhaStats } from '../domain/partida';
import type { Funcao, Jogadora } from '../domain/tipos';
import { Carta, Segmentado, Topo } from '../ui/comum';

const ESTRUTURA: Record<number, Funcao> = { 4: 'Ponteira', 3: 'Central', 2: 'Oposta', 5: 'Ponteira', 6: 'Central', 1: 'Levantadora' };

export function Cartas() {
  const { lista, porId } = useJogadoras();
  const [aba, setAba] = useState<'time' | 'todas'>('time');
  const [escala, setEscala] = useState<'atual' | 'melhor'>('atual');
  const [filtro, setFiltro] = useState<Funcao | 'Todas'>('Todas');
  const [aberta, setAberta] = useState<string | null>(null);

  // temporada = soma de todos os jogos de quadra (mesmo cálculo da planilha)
  const temporada = useLiveQuery(async () => {
    const jogos = (await db.jogos.toArray()).filter((j) => j.modalidade === 'quadra').sort((a, b) => a.criadoEm - b.criadoEm);
    return Promise.all(jogos.map(async (j) => ({ j, evs: await eventosDoJogo(j.id) })));
  }, []);

  const { linhas, sets, ultima } = useMemo(() => {
    const porJog: Record<string, LinhaStats[]> = {}; const sets: Record<string, number> = {};
    let ultima: string[] = [];
    let liberoUlt: string | null = null;
    for (const { j, evs } of temporada || []) {
      const dados = calcularJogo(j, evs, porId);
      Object.entries(dados.linhas).forEach(([id, l]) => { (porJog[id] = porJog[id] || []).push(l); });
      Object.entries(dados.d.stats.setsJogados).forEach(([id, n]) => { sets[id] = (sets[id] || 0) + n; });
      const e = dados.d.estado;
      ultima = e.quadra.map((id) => (e.libero && id === e.libero.id ? e.libero.no : id));
      liberoUlt = j.libero;
    }
    const linhas: Record<string, LinhaStats> = {};
    Object.entries(porJog).forEach(([id, ls]) => { linhas[id] = somarLinhas(ls); });
    return { linhas, sets, ultima: { quadra: ultima, libero: liberoUlt } };
  }, [temporada, porId]);

  const nota = (j: Jogadora) => avaliar(linhas[j.id] || linhaVazia(), j.funcao, sets[j.id] || 0).geral;
  const ativas = lista.filter((j) => j.situacao === 'Ativa' && j.modalidades.includes('quadra'));

  const melhor = useMemo(() => {
    const usados = new Set<string>(); const m: Record<number, string | null> = {};
    [2, 3, 6, 1, 4, 5].forEach((p) => {
      const c = ativas.filter((j) => j.funcao === ESTRUTURA[p] && !usados.has(j.id)).sort((a, b) => nota(b) - nota(a))[0];
      m[p] = c ? c.id : null; if (c) usados.add(c.id);
    });
    return m;
  }, [ativas, linhas, sets]); // eslint-disable-line react-hooks/exhaustive-deps

  const atual: Record<number, string | null> = {};
  [1, 2, 3, 4, 5, 6].forEach((p) => { atual[p] = ultima.quadra[p - 1] && porId[ultima.quadra[p - 1]] ? ultima.quadra[p - 1] : null; });
  const temAtual = Object.values(atual).some(Boolean);
  const esc = escala === 'atual' && temAtual ? atual : melhor;
  const libero = (ultima.libero && porId[ultima.libero]) || ativas.filter((j) => j.funcao === 'Líbero').sort((a, b) => nota(b) - nota(a))[0] || null;
  const emQuadra = new Set([...Object.values(esc).filter(Boolean) as string[], libero?.id]);
  const banco = lista.filter((j) => j.modalidades.includes('quadra') && !emQuadra.has(j.id)).sort((a, b) => nota(b) - nota(a));
  const noTime = [...Object.values(esc).filter(Boolean) as string[], ...(libero ? [libero.id] : [])].map((id) => porId[id]);
  const media = noTime.length ? Math.round(noTime.reduce((a, j) => a + nota(j), 0) / noTime.length) : 0;
  const entram = Object.values(melhor).filter((id) => id && !Object.values(atual).includes(id)) as string[];
  const saem = Object.values(atual).filter((id) => id && !Object.values(melhor).includes(id)) as string[];

  const Slot = ({ p }: { p: number }) => {
    const id = esc[p];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        {id && porId[id] ? <Carta j={porId[id]} linha={linhas[id] || linhaVazia()} sets={sets[id] || 0} aoTocar={() => setAberta(id)} />
          : <div className="vazio" style={{ width: 150, height: 210, display: 'flex', alignItems: 'center' }}>Sem {ESTRUTURA[p].toLowerCase()} ativa</div>}
        <span style={{ fontSize: 11, fontWeight: 700, color: '#E7D6C3', letterSpacing: '.08em' }}>POSIÇÃO {p}</span>
      </div>
    );
  };

  const jA = aberta ? porId[aberta] : null;
  const lA = jA ? linhas[jA.id] || linhaVazia() : null;
  const nA = jA && lA ? avaliar(lA, jA.funcao, sets[jA.id] || 0) : null;

  return (
    <main className="tela">
      <Topo voltar="/elenco" titulo="Cartas do time" sub="Notas da temporada de quadra, calculadas a partir das estatísticas dos jogos" />
      <Segmentado rotulo="Visão" valor={aba} aoMudar={setAba} opcoes={[['time', 'Time em quadra'], ['todas', 'Todas as cartas']]} />
      {Object.keys(linhas).length === 0 && <div className="aviso aviso-azul">Ainda não há jogos de quadra marcados: todas as notas começam em 45. Elas sobem conforme os jogos são anotados.</div>}

      {aba === 'time' && (<>
        <section className="card" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
          <div><span className="sub">Média do time</span><div className="num" style={{ fontSize: 40, color: 'var(--laranja-texto)', lineHeight: 1 }}>{media}</div></div>
          <div className="cresce" />
          <Segmentado rotulo="Escalação" valor={escala} aoMudar={setEscala} opcoes={[['atual', temAtual ? 'Escalação atual' : 'Última (sem jogos)'], ['melhor', 'Melhor nota']]} />
        </section>
        {escala === 'melhor' && entram.length > 0 && temAtual && (
          <div className="aviso">Pelas notas, {entram.map((id) => porId[id].nome).join(' e ')} entraria{entram.length > 1 ? 'm' : ''} no lugar de {saem.map((id) => porId[id]?.nome).join(' e ')}.
            {entram.some((id) => (sets[id] || 0) < 10) && ' Atenção: amostra pequena (' + entram.filter((id) => (sets[id] || 0) < 10).map((id) => porId[id].nome + ' com ' + (sets[id] || 0) + ' sets').join(', ') + ').'}</div>
        )}
        <div className="quadra" style={{ padding: '0 14px 18px', gap: 18 }}>
          <div className="rede" style={{ margin: '0 -14px' }}>REDE</div>
          {[[4, 3, 2], [5, 6, 1]].map((f, k) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-evenly', flexWrap: 'wrap', gap: 12 }}>{f.map((p) => <Slot key={p} p={p} />)}</div>
          ))}
        </div>
        <div className="linha" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {libero && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <strong style={{ fontSize: 13, color: 'var(--laranja-texto)' }}>LÍBERO</strong>
              <Carta j={libero} linha={linhas[libero.id] || linhaVazia()} sets={sets[libero.id] || 0} tamanho="mini" aoTocar={() => setAberta(libero.id)} />
            </div>
          )}
          <div className="cresce" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <strong style={{ fontSize: 13, color: 'var(--suave)' }}>BANCO</strong>
            <div className="linha" style={{ flexWrap: 'wrap' }}>
              {banco.map((j) => <Carta key={j.id} j={j} linha={linhas[j.id] || linhaVazia()} sets={sets[j.id] || 0} tamanho="mini" aoTocar={() => setAberta(j.id)} />)}
            </div>
          </div>
        </div>
      </>)}

      {aba === 'todas' && (<>
        <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
          {(['Todas', 'Levantadora', 'Oposta', 'Ponteira', 'Central', 'Líbero'] as const).map((f) => (
            <button key={f} className="chip" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{f === 'Todas' ? 'Todas' : SIGLA[f]}</button>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'space-evenly' }}>
          {lista.filter((j) => j.modalidades.includes('quadra') && (filtro === 'Todas' || j.funcao === filtro)).sort((a, b) => nota(b) - nota(a))
            .map((j) => <Carta key={j.id} j={j} linha={linhas[j.id] || linhaVazia()} sets={sets[j.id] || 0} aoTocar={() => setAberta(j.id)} />)}
        </div>
        <span className="sub">Ouro: 80 ou mais · Prata: 70 a 79 · Bronze: abaixo de 70 · Carta apagada = lesionada ou afastada.</span>
      </>)}

      {jA && lA && nA && (
        <div className="fundo-modal" role="dialog" aria-modal="true" aria-label={'Carta de ' + jA.nome} onClick={() => setAberta(null)}>
          <div className="janela" style={{ width: 'min(760px, 96vw)' }} onClick={(e) => e.stopPropagation()}>
            <div className="linha" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
              <Carta j={jA} linha={lA} sets={sets[jA.id] || 0} tamanho="grande" />
              <div className="cresce" style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 260 }}>
                <div className="linha"><div className="cresce"><strong style={{ fontSize: 20 }}>#{jA.num ?? '–'} {jA.nome}</strong><div className="sub">{jA.funcao} · {sets[jA.id] || 0} sets · {pontosDe(lA)} pontos</div></div><button className="btn" onClick={() => setAberta(null)}>Fechar</button></div>
                {[
                  ['ATQ', `${lA.atq.pts} pontos em ${lA.atq.pts + lA.atq.err + lA.atq.bloq + lA.atq.cont} ataques · ${lA.atq.err} erros · ${lA.atq.bloq} bloqueados`],
                  ['SAQ', `${lA.saq.ace} aces e ${lA.saq.err} erros em ${lA.saq.ace + lA.saq.jogo + lA.saq.err} saques`],
                  ['PAS', `A ${lA.rec.A} · B ${lA.rec.B} · C ${lA.rec.C} · erro ${lA.rec.E}`],
                  ['BLQ', `${lA.blq.pts} pontos de bloqueio (${sets[jA.id] ? decimal(lA.blq.pts / sets[jA.id], 2) : '—'} por set)`],
                  ['LEV', `${lA.lev.ast + lA.lev.boa} bons de ${lA.lev.ast + lA.lev.boa + lA.lev.ruim + lA.lev.err} (${pct(lA.lev.ast + lA.lev.boa, lA.lev.ast + lA.lev.boa + lA.lev.ruim + lA.lev.err)})`],
                  ['REG', `Erros em ${pct(lA.atq.err + lA.atq.bloq + lA.saq.err + lA.rec.E, lA.atq.pts + lA.atq.err + lA.atq.bloq + lA.atq.cont + lA.saq.ace + lA.saq.jogo + lA.saq.err + lA.rec.A + lA.rec.B + lA.rec.C + lA.rec.E)} das ações`]
                ].map(([k, t]) => (
                  <div key={k} style={{ display: 'grid', gridTemplateColumns: '44px minmax(0,1fr) 40px', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--linha)', minHeight: 42 }}>
                    <strong style={{ color: 'var(--laranja-texto)', fontSize: 13 }}>{k}</strong><span className="sub" style={{ color: 'var(--claro)' }}>{t}</span><span className="num" style={{ fontSize: 22, textAlign: 'right' }}>{nA.attrs[k as keyof typeof nA.attrs]}</span>
                  </div>
                ))}
                <div className="sub" style={{ lineHeight: 1.5 }}><strong style={{ color: 'var(--claro)' }}>Nota geral para {jA.funcao.toLowerCase()}:</strong> {formula(jA.funcao)}. Cada atributo vai de 40 a 99; com menos de 20 ações no fundamento a nota fica em 45.</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
