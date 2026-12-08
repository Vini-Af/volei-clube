import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adicionarEvento, db, novoId } from '../db/banco';
import { useJogadoras, useJogo } from '../db/hooks';
import type { Jogada } from '../domain/tipos';
import { Icone, Interruptor, Topo } from '../ui/comum';

const W = 600, H = 780;
type Seta = Jogada['setas'][number];
type Ferramenta = 'mover' | 'mov' | 'bola';

const PRONTAS: Omit<Jogada, 'id' | 'modalidade'>[] = [
  { nome: 'Rodízio (posições base)', pos: [[500, 640], [500, 290], [300, 290], [100, 290], [100, 640], [300, 660]], bola: [560, 752], adv: [[110, 95], [300, 95], [490, 95]], setas: [] },
  { nome: 'Recepção em W', pos: [[510, 640], [430, 470], [170, 470], [410, 225], [90, 640], [300, 650]], bola: [300, 50], adv: [[110, 95], [300, 95], [490, 95]], setas: [{ x1: 300, y1: 60, x2: 300, y2: 610, tipo: 'bola' }] },
  { nome: 'Recepção em 3', pos: [[490, 620], [530, 260], [250, 225], [410, 225], [110, 620], [300, 650]], bola: [120, 50], adv: [[110, 95], [300, 95], [490, 95]], setas: [{ x1: 130, y1: 60, x2: 280, y2: 610, tipo: 'bola' }] },
  { nome: 'Defesa: bloqueio duplo na saída', pos: [[520, 660], [480, 215], [400, 215], [110, 410], [100, 600], [300, 710]], bola: [520, 110], adv: [[110, 95], [300, 95], [520, 140]], setas: [{ x1: 520, y1: 130, x2: 260, y2: 560, tipo: 'bola' }, { x1: 140, y1: 250, x2: 110, y2: 380, tipo: 'mov' }] }
];

interface Quadro { toks: Record<string, [number, number]>; setas: Seta[]; ordem: string[] }

export function Prancheta() {
  const [params] = useSearchParams();
  const jogoId = params.get('jogo') || undefined;
  const { dados, porId } = useJogo(jogoId);
  const { lista } = useJogadoras();
  const salvas = useLiveQuery(() => db.jogadas.toArray(), []) || [];
  const [q, setQ] = useState<Quadro | null>(null);
  const [hist, setHist] = useState<Quadro[]>([]);
  const [ferr, setFerr] = useState<Ferramenta>('mover');
  const [adv, setAdv] = useState(true);
  const [ativa, setAtiva] = useState('Rodízio (posições base)');
  const [alterada, setAlterada] = useState(false);
  const [benchSel, setBenchSel] = useState<string | null>(null);
  const [nomeNova, setNomeNova] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const drag = useRef<string | null>(null);
  const [draft, setDraft] = useState<Seta | null>(null);
  const quadraRef = useRef<HTMLDivElement>(null);

  // abre com a formação real do jogo (ou com as 6 primeiras ativas)
  // com jogo: espera os dados do jogo (senão abriria com o elenco na ordem de número, não com a quadra real)
  const ordemBase: string[] = jogoId
    ? (dados ? dados.d.estado.quadra.map((id) => (dados.d.estado.libero && id === dados.d.estado.libero.id ? dados.d.estado.libero.no : id)) : [])
    : lista.filter((j) => j.situacao === 'Ativa' && j.funcao !== 'Líbero').slice(0, 6).map((j) => j.id);

  const montar = (p: Omit<Jogada, 'id' | 'modalidade'>, ordem: string[]): Quadro => {
    const toks: Quadro['toks'] = {};
    ordem.forEach((id, i) => { if (p.pos[i]) toks[id] = [p.pos[i][0], p.pos[i][1]]; });
    p.adv.forEach((a, i) => { toks['adv' + i] = [a[0], a[1]]; });
    toks.bola = [p.bola[0], p.bola[1]];
    return { toks, setas: p.setas.map((s) => ({ ...s })), ordem };
  };

  useEffect(() => {
    if (!q && ordemBase.length === 6) setQ(montar(PRONTAS[0], ordemBase));
  }, [ordemBase.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!q) return <main className="tela"><Topo voltar={jogoId ? `/jogo/${jogoId}` : '/'} titulo="Prancheta tática" /><div className="vazio">{jogoId && !dados ? 'Carregando a quadra do jogo…' : jogoId ? 'A prancheta é para jogos de quadra (6 jogadoras).' : 'Cadastre pelo menos 6 jogadoras ativas (sem contar a líbero) para usar a prancheta.'}</div></main>;

  const guardar = () => setHist((h) => [...h.slice(-40), JSON.parse(JSON.stringify(q))]);
  const ponto = (e: PE) => {
    const r = quadraRef.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W)), Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H))] as [number, number];
  };
  const pegar = (id: string) => (e: PE) => {
    if (ferr !== 'mover') return;
    e.stopPropagation();
    if (benchSel && q.ordem.includes(id)) {
      guardar();
      const toks = { ...q.toks, [benchSel]: q.toks[id] }; delete toks[id];
      setQ({ ...q, toks, ordem: q.ordem.map((x) => (x === id ? benchSel : x)) });
      setBenchSel(null); setAlterada(true);
      return;
    }
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    guardar(); drag.current = id;
  };
  const baixo = (e: PE) => {
    if (ferr === 'mover') return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const [x, y] = ponto(e);
    setDraft({ x1: x, y1: y, x2: x, y2: y, tipo: ferr });
  };
  const mover = (e: PE) => {
    if (drag.current) { const p = ponto(e); setQ((atual) => atual && ({ ...atual, toks: { ...atual.toks, [drag.current!]: p } })); setAlterada(true); }
    else if (draft) { const [x, y] = ponto(e); setDraft({ ...draft, x2: x, y2: y }); }
  };
  const soltar = () => {
    if (drag.current) { drag.current = null; return; }
    if (draft) {
      if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 24) { guardar(); setQ({ ...q, setas: [...q.setas, draft] }); setAlterada(true); }
      setDraft(null);
    }
  };

  const carregar = (p: Omit<Jogada, 'id' | 'modalidade'>) => { guardar(); setQ(montar(p, q.ordem)); setAtiva(p.nome); setAlterada(false); };
  const salvar = async () => {
    const nome = nomeNova.trim() || 'Jogada ' + (salvas.length + 1);
    const j: Jogada = { id: novoId(), nome, modalidade: 'quadra', pos: q.ordem.map((id) => q.toks[id]), bola: q.toks.bola, adv: [0, 1, 2].map((i) => q.toks['adv' + i]), setas: q.setas };
    await db.jogadas.add(j); setAtiva(nome); setAlterada(false); setNomeNova(''); setMsg('Jogada salva.');
  };

  /** Lê a posição de cada jogadora pela zona da quadra e aplica no jogo. */
  const aplicar = async () => {
    if (!dados) return;
    const zona = ([x, y]: [number, number]) => {
      const col = x < 200 ? 0 : x < 400 ? 1 : 2;
      return y < 380 ? [4, 3, 2][col] : [5, 6, 1][col];
    };
    const esc: (string | null)[] = Array(6).fill(null);
    for (const id of q.ordem) {
      const z = zona(q.toks[id]);
      if (esc[z - 1]) { setMsg('Duas jogadoras na mesma zona (posição ' + z + '). Deixe uma em cada zona.'); setConfirmar(false); return; }
      esc[z - 1] = id;
    }
    await adicionarEvento(dados.jogo.id, { tipo: 'corrigirEscalacao', escalacao: esc as string[] });
    setConfirmar(false); setMsg('Escalação aplicada ao jogo.');
  };

  const banco = lista.filter((j) => j.situacao === 'Ativa' && j.modalidades.includes('quadra') && !q.ordem.includes(j.id));
  const pct = (v: number, t: number) => (v / t) * 100 + '%';
  const setas = draft ? [...q.setas, draft] : q.setas;

  return (
    <main className="tela">
      <Topo voltar={jogoId ? `/jogo/${jogoId}` : '/'} titulo="Prancheta tática" sub={dados ? 'Cópia da quadra agora · não muda o jogo até você aplicar' : 'Monte e salve jogadas'}>
        {dados && <button className="btn btn-primario" onClick={() => setConfirmar(true)}>Aplicar como escalação</button>}
      </Topo>

      <div className="linha" style={{ flexWrap: 'wrap' }}>
        <div className="seg" role="group" aria-label="Ferramenta">
          {([['mover', 'Mover'], ['mov', 'Movimento'], ['bola', 'Bola']] as [Ferramenta, string][]).map(([f, l]) => (
            <button key={f} aria-pressed={ferr === f} onClick={() => { setFerr(f); setBenchSel(null); }}>{l}</button>
          ))}
        </div>
        <Interruptor ligado={adv} aoMudar={setAdv}>Adversárias</Interruptor>
        <div className="cresce" />
        <button className="btn btn-icone" aria-label="Desfazer" disabled={!hist.length} onClick={() => { setQ(hist[hist.length - 1]); setHist(hist.slice(0, -1)); }}><Icone nome="desfazer" /></button>
        <button className="btn" onClick={() => { if (q.setas.length) { guardar(); setQ({ ...q, setas: [] }); } }}>Apagar setas</button>
      </div>

      {confirmar && (
        <div className="aviso linha" style={{ flexWrap: 'wrap' }}>
          <span className="cresce">Isso troca quem está em cada posição no jogo. Cada jogadora vai para a zona onde está na prancheta.</span>
          <button className="btn" onClick={() => setConfirmar(false)}>Cancelar</button>
          <button className="btn btn-primario" onClick={aplicar}>Aplicar</button>
        </div>
      )}
      {msg && <div className="aviso aviso-azul" role="status">{msg}</div>}

      <div className="grade" style={{ gridTemplateColumns: 'minmax(0, 600px) minmax(160px, 1fr)', alignItems: 'start' }}>
        <div>
          <div ref={quadraRef} onPointerDown={baixo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
            style={{ position: 'relative', width: '100%', aspectRatio: `${W} / ${H}`, borderRadius: 12, overflow: 'hidden', background: 'var(--quadra)', touchAction: 'none', cursor: ferr === 'mover' ? 'default' : 'crosshair', userSelect: 'none' }}>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
              <rect x="0" y="0" width={W} height="175" fill="#2A1C10" />
              <text x={W / 2} y="26" textAnchor="middle" fill="#A8866A" fontSize="13" fontWeight="700" letterSpacing="3">LADO ADVERSÁRIO · ZONA DE ATAQUE</text>
              <rect x="0" y="175" width={W} height="10" fill="#CBD5E1" />
              <rect x="1.5" y="185" width={W - 3} height={H - 187} fill="none" stroke="#E7D6C3" strokeWidth="3" />
              <line x1="0" y1="380" x2={W} y2="380" stroke="#E7D6C3" strokeWidth="3" strokeDasharray="12 8" />
              {[[100, 300, '4'], [300, 300, '3'], [500, 300, '2'], [100, 620, '5'], [300, 620, '6'], [500, 620, '1']].map(([x, y, t]) => (
                <text key={t} x={x} y={y} textAnchor="middle" fill="rgba(255,255,255,0.08)" fontSize="72" fontWeight="800">{t}</text>
              ))}
              <defs>
                <marker id="ponta-mov" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#FB923C" /></marker>
                <marker id="ponta-bola" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#FDE68A" /></marker>
              </defs>
              {setas.map((s, i) => (
                <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.tipo === 'bola' ? '#FDE68A' : '#FB923C'} strokeWidth="5" strokeLinecap="round"
                  strokeDasharray={s.tipo === 'bola' ? '14 10' : undefined} markerEnd={`url(#ponta-${s.tipo})`} />
              ))}
            </svg>
            {adv && [0, 1, 2].map((i) => q.toks['adv' + i] && (
              <div key={i} onPointerDown={pegar('adv' + i)} style={{ position: 'absolute', left: pct(q.toks['adv' + i][0], W), top: pct(q.toks['adv' + i][1], H), transform: 'translate(-50%,-50%)', width: 46, height: 46, borderRadius: 999, background: '#1D4ED8', border: '2px solid #93C5FD', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, touchAction: 'none' }}>A{i + 1}</div>
            ))}
            {q.ordem.map((id) => q.toks[id] && (
              <div key={id} onPointerDown={pegar(id)} style={{ position: 'absolute', left: pct(q.toks[id][0], W), top: pct(q.toks[id][1], H), transform: 'translate(-50%,-50%)', touchAction: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div className="num" style={{ width: 'clamp(44px, 10vw, 64px)', height: 'clamp(44px, 10vw, 64px)', borderRadius: 999, background: 'var(--sup2)', border: '3px solid ' + (benchSel ? 'var(--azul)' : '#E7D6C3'), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'clamp(20px, 4vw, 28px)', boxShadow: '0 4px 12px rgba(0,0,0,.45)' }}>{porId[id]?.num ?? '–'}</div>
                <span style={{ marginTop: 2, padding: '1px 8px', borderRadius: 999, background: 'rgba(10,15,26,.85)', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{porId[id]?.nome}</span>
              </div>
            ))}
            <div onPointerDown={pegar('bola')} aria-label="Bola" style={{ position: 'absolute', left: pct(q.toks.bola[0], W), top: pct(q.toks.bola[1], H), transform: 'translate(-50%,-50%)', width: 30, height: 30, borderRadius: 999, background: '#FDE68A', border: '2px solid #1C0F05', touchAction: 'none' }} />
          </div>
          <span className="sub">{benchSel ? `Toque na jogadora da quadra que sai para ${porId[benchSel]?.nome} entrar.` : ferr === 'mover' ? 'Arraste as jogadoras, as adversárias e a bola.' : ferr === 'mov' ? 'Arraste na quadra para desenhar o deslocamento.' : 'Arraste na quadra para desenhar a trajetória da bola.'}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>Jogadas</strong>
          {[...PRONTAS, ...salvas].map((p) => (
            <div key={p.nome} className="linha" style={{ gap: 4 }}>
              <button className="chip cresce" aria-pressed={ativa === p.nome} style={{ textAlign: 'left', minHeight: 52 }} onClick={() => carregar(p)}>{p.nome}{ativa === p.nome && alterada ? ' · alterada' : ''}</button>
              {'id' in p && <button className="btn btn-icone" aria-label={'Apagar ' + p.nome} onClick={() => confirm('Apagar ' + p.nome + '?') && db.jogadas.delete((p as Jogada).id)}>✕</button>}
            </div>
          ))}
          <label className="rotulo" style={{ marginTop: 8 }}>Salvar o que está na quadra
            <input className="campo" value={nomeNova} onChange={(e) => setNomeNova(e.target.value)} placeholder="Nome da jogada" />
          </label>
          <button className="btn btn-claro" onClick={salvar}>Salvar jogada</button>
        </div>
      </div>

      <section className="card">
        <div className="linha"><strong className="cresce">Banco</strong><span className="sub">Toque numa reserva e depois numa jogadora da quadra para simular a troca</span></div>
        <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
          {banco.map((j) => <button key={j.id} className="chip" aria-pressed={benchSel === j.id} onClick={() => { setFerr('mover'); setBenchSel(benchSel === j.id ? null : j.id); }}>#{j.num ?? '–'} {j.nome} · <span className="sub">{j.funcao}</span></button>)}
          {banco.length === 0 && <span className="sub">Ninguém no banco.</span>}
        </div>
      </section>
    </main>
  );
}
