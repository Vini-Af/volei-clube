import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { criarJogo, db, novoId } from '../db/banco';
import { useJogadoras } from '../db/hooks';
import { jogadorasEmQuadra, validarFormato } from '../domain/formatos';
import type { Formato, Jogo, Lado, Modalidade, ModoAnotacao } from '../domain/tipos';
import { Interruptor, Segmentado, Stepper, Topo } from '../ui/comum';
import { FormatoEditor } from '../ui/FormatoEditor';

const ORDEM_QUADRA = [4, 3, 2, 5, 6, 1];
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function NovoJogo() {
  const nav = useNavigate();
  const { lista, porId } = useJogadoras();
  const formatos = useLiveQuery(() => db.formatos.toArray(), []) || [];
  const jogosAnteriores = useLiveQuery(() => db.jogos.orderBy('criadoEm').reverse().limit(20).toArray(), []) || [];

  const [adversario, setAdversario] = useState('');
  const [local, setLocal] = useState('');
  const [data, setData] = useState(hoje());
  const [hora, setHora] = useState('');
  const [mod, setMod] = useState<Modalidade>('quadra');
  const [fmtId, setFmtId] = useState<string>('');
  const [custom, setCustom] = useState<Formato | null>(null);
  const [modo, setModo] = useState<ModoAnotacao>('rapido');
  const [posicoes, setPosicoes] = useState<Record<number, string>>({});
  const [slotSel, setSlotSel] = useState(1);
  const [libero, setLibero] = useState<string | null>(null);
  const [saque, setSaque] = useState<Lado>('nos');
  const [rodizioAuto, setRodizioAuto] = useState(true);
  const [liberoAuto, setLiberoAuto] = useState(false);
  const [emAndamento, setEmAndamento] = useState(false);
  const [placar, setPlacar] = useState({ setsNos: 0, setsEles: 0, nos: 0, eles: 0 });

  const n = jogadorasEmQuadra(mod);
  const chaves = mod === 'quadra' ? ORDEM_QUADRA : [1, 2];
  const disponiveis = lista.filter((j) => j.situacao === 'Ativa' && j.modalidades.includes(mod));
  const daModalidade = formatos.filter((f) => f.modalidade === mod);
  const formato: Formato | undefined = fmtId === 'custom' ? custom || undefined : formatos.find((f) => f.id === fmtId);

  // formato padrão e última escalação usada nesta modalidade
  useEffect(() => {
    const padrao = daModalidade.find((f) => f.padrao) || daModalidade[0];
    if (padrao && (!fmtId || (fmtId !== 'custom' && !daModalidade.some((f) => f.id === fmtId)))) setFmtId(padrao.id);
  }, [mod, formatos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPosicoes({}); setSlotSel(1); setLibero(null);
    db.jogos.orderBy('criadoEm').reverse().filter((j) => j.modalidade === mod).first().then(async (ult) => {
      if (!ult) return;
      const ev = await db.eventos.where('[jogoId+ordem]').equals([ult.id, 0]).first();
      if (ev && (ev.ev.tipo === 'inicioSet' || ev.ev.tipo === 'ajuste')) {
        const p: Record<number, string> = {};
        ev.ev.escalacao.forEach((id, i) => { if (porId[id]?.situacao === 'Ativa') p[i + 1] = id; });
        setPosicoes(p);
      }
      if (ult.libero && porId[ult.libero]?.situacao === 'Ativa') setLibero(ult.libero);
      setLiberoAuto(ult.liberoAuto);
    });
  }, [mod, lista.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const recentes = useMemo(() => Array.from(new Set(jogosAnteriores.map((j) => j.adversario).filter(Boolean))).slice(0, 4), [jogosAnteriores]);
  const ondeEsta = (id: string) => Number(Object.keys(posicoes).find((k) => posicoes[Number(k)] === id)) || null;
  const escolher = (id: string) => {
    if (id === libero) return;
    const p = { ...posicoes };
    const onde = ondeEsta(id);
    if (onde) { if (posicoes[slotSel]) p[onde] = posicoes[slotSel]; else delete p[onde]; }
    p[slotSel] = id;
    setPosicoes(p);
    setSlotSel(chaves[(chaves.indexOf(slotSel) + 1) % chaves.length]);
  };
  const escalacao = Array.from({ length: n }, (_, i) => posicoes[i + 1]);
  const completa = escalacao.every(Boolean) && new Set(escalacao).size === n;
  const errosFormato = formato ? validarFormato(formato) : ['Escolha um formato.'];
  const pode = completa && errosFormato.length === 0 && adversario.trim().length > 0;

  const comecar = async () => {
    if (!formato || !pode) return;
    const jogo: Jogo = {
      id: novoId(), criadoEm: Date.now(), data, hora, local: local.trim(), adversario: adversario.trim(), modalidade: mod,
      formato: { ...formato }, modo, rodizioAuto, liberoAuto: mod === 'quadra' && liberoAuto && !!libero, libero: mod === 'quadra' ? libero : null, ajustes: {}, encerrado: false
    };
    if (fmtId === 'custom' && custom) await db.formatos.put({ ...custom, padrao: false });
    await criarJogo(jogo, emAndamento
      ? { tipo: 'ajuste', ...placar, saque, escalacao: escalacao as string[] }
      : { tipo: 'inicioSet', escalacao: escalacao as string[], saque });
    nav('/jogo/' + jogo.id, { replace: true });
  };

  return (
    <main className="tela">
      <Topo voltar="/" titulo="Novo jogo" />

      <section className="card">
        <h2>Partida</h2>
        <label className="rotulo">Adversário
          <input className="campo" value={adversario} onChange={(e) => setAdversario(e.target.value)} placeholder="Nome do time adversário" />
        </label>
        {recentes.length > 0 && (
          <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="sub">Já enfrentados:</span>
            {recentes.map((r) => <button key={r} className="chip" onClick={() => setAdversario(r)}>{r}</button>)}
          </div>
        )}
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <label className="rotulo">Local<input className="campo" value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Ginásio ou quadra" /></label>
          <label className="rotulo">Data<input className="campo" type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
          <label className="rotulo">Hora<input className="campo" type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></label>
        </div>
      </section>

      <section className="card">
        <h2>Modalidade e formato</h2>
        <Segmentado rotulo="Modalidade" valor={mod} aoMudar={(m) => { setMod(m); setFmtId(''); setCustom(null); }} opcoes={[['quadra', 'Quadra'], ['praia', 'Praia']]} />
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          {daModalidade.map((f) => (
            <button key={f.id} className="chip" aria-pressed={fmtId === f.id} onClick={() => setFmtId(f.id)} style={{ textAlign: 'left', minHeight: 72 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{f.nome}</div>
              <div className="sub">{f.tipo === 'melhor' ? 'Melhor de ' + f.sets : f.sets + ' sets fixos'} · {f.pontos}{f.pontosUltimo !== f.pontos ? '/' + f.pontosUltimo : ''} pontos</div>
            </button>
          ))}
          <button className="chip" aria-pressed={fmtId === 'custom'} style={{ textAlign: 'left', minHeight: 72 }}
            onClick={() => { setFmtId('custom'); setCustom({ ...(formato || daModalidade[0]), id: novoId(), nome: '', modalidade: mod }); }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Personalizado</div>
            <div className="sub">Monte do seu jeito; fica salvo nos formatos</div>
          </button>
        </div>
        {fmtId === 'custom' && custom && <FormatoEditor f={custom} aoMudar={setCustom} />}
        {fmtId === 'custom' && errosFormato.map((e) => <div key={e} className="aviso">{e}</div>)}
      </section>

      <section className="card">
        <h2>Como vai anotar</h2>
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
          {([['completo', 'Completo', 'Ponto por jogadora nos dois times'], ['rapido', 'Rápido', 'Nossas jogadoras uma a uma, adversário só o total'], ['placar', 'Só placar', 'Jogo-treino, sem estatística']] as const).map(([v, t, d]) => (
            <button key={v} className="chip" aria-pressed={modo === v} onClick={() => setModo(v)} style={{ textAlign: 'left', minHeight: 84 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{t}</div><div className="sub">{d}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="linha" style={{ flexWrap: 'wrap' }}>
          <h2 className="cresce">{emAndamento ? 'Quem está em quadra agora' : 'Escalação inicial'}</h2>
          <span className="sub">{mod === 'quadra' ? 'Toque numa posição e depois na jogadora' : 'Escolha a dupla (1 saca primeiro)'}</span>
        </div>
        <div className="quadra">
          <div className="rede">REDE</div>
          <div className="fileira" style={{ gridTemplateColumns: `repeat(${mod === 'quadra' ? 3 : 2}, minmax(0, 1fr))` }}>
            {chaves.map((k) => {
              const j = posicoes[k] ? porId[posicoes[k]] : null;
              return (
                <button key={k} className={'atleta' + (k === 1 && saque === 'nos' ? ' saca' : '')} style={{ minHeight: 90, outline: slotSel === k ? '3px solid var(--azul)' : undefined }} aria-pressed={slotSel === k} onClick={() => setSlotSel(k)}>
                  <span className="sub">{mod === 'quadra' ? 'Posição ' + k : 'Jogadora ' + k}{k === 1 && saque === 'nos' ? ' · saca' : ''}</span>
                  <span className="num" style={{ fontSize: 28 }}>{j ? j.num ?? '–' : '+'}</span>
                  <span style={{ fontWeight: 600, color: j ? undefined : 'var(--suave)' }}>{j ? j.nome : 'Escolher'}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
          {disponiveis.map((j) => {
            const onde = ondeEsta(j.id);
            const ehLib = libero === j.id;
            return (
              <button key={j.id} className="chip linha" disabled={ehLib} onClick={() => escolher(j.id)} style={{ minHeight: 56, background: onde ? 'var(--laranja-fundo)' : undefined }}>
                <span className="num" style={{ fontSize: 22, width: 28 }}>{j.num ?? '–'}</span>
                <span style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>{j.nome}<span className="sub">{onde ? (mod === 'quadra' ? 'Posição ' + onde : 'Jogadora ' + onde) : ehLib ? 'Líbero' : j.funcao}</span></span>
              </button>
            );
          })}
        </div>
        {disponiveis.length < n && <div className="aviso">Faltam jogadoras ativas que jogam {mod === 'quadra' ? 'quadra' : 'praia'}. Ajuste no Elenco.</div>}
        {mod === 'quadra' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--borda)', paddingTop: 10 }}>
            <span className="rotulo">Líbero</span>
            <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
              <button className="chip" aria-pressed={libero === null} onClick={() => setLibero(null)}>Sem líbero</button>
              {disponiveis.filter((j) => !ondeEsta(j.id)).map((j) => (
                <button key={j.id} className="chip" aria-pressed={libero === j.id} onClick={() => setLibero(j.id)}>#{j.num ?? '–'} {j.nome}</button>
              ))}
            </div>
            {libero && <Interruptor ligado={liberoAuto} aoMudar={setLiberoAuto}>Líbero entra sozinha no lugar das centrais no fundo</Interruptor>}
          </div>
        )}
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', borderTop: '1px solid var(--borda)', paddingTop: 10 }}>
          <div className="rotulo">{emAndamento ? 'Quem está sacando' : 'Quem saca primeiro'}
            <Segmentado rotulo="Saque" valor={saque} aoMudar={setSaque} opcoes={[['nos', 'Nosso time'], ['eles', adversario.trim() || 'Adversário']]} />
          </div>
          <div className="rotulo">Rodízio
            <Interruptor ligado={rodizioAuto} aoMudar={setRodizioAuto}>Girar automaticamente</Interruptor>
          </div>
        </div>
      </section>

      <section className="card">
        <Interruptor ligado={emAndamento} aoMudar={setEmAndamento}>O jogo já começou (marcar a partir do placar atual)</Interruptor>
        {emAndamento && formato && (
          <div>
            <Stepper rotulo="Sets — nosso time" valor={placar.setsNos} min={0} max={formato.tipo === 'melhor' ? Math.ceil(formato.sets / 2) - 1 : formato.sets - 1} aoMudar={(v) => setPlacar({ ...placar, setsNos: v })} />
            <Stepper rotulo={'Sets — ' + (adversario || 'adversário')} valor={placar.setsEles} min={0} max={formato.tipo === 'melhor' ? Math.ceil(formato.sets / 2) - 1 : formato.sets - 1} aoMudar={(v) => setPlacar({ ...placar, setsEles: v })} />
            <Stepper rotulo="Pontos no set — nosso time" valor={placar.nos} min={0} max={60} aoMudar={(v) => setPlacar({ ...placar, nos: v })} />
            <Stepper rotulo={'Pontos no set — ' + (adversario || 'adversário')} valor={placar.eles} min={0} max={60} aoMudar={(v) => setPlacar({ ...placar, eles: v })} />
            <span className="sub">Os pontos anteriores entram no placar, mas não nas estatísticas por jogadora.</span>
          </div>
        )}
      </section>

      {!adversario.trim() && <div className="aviso aviso-azul">Falta o nome do adversário.</div>}
      <button className="btn btn-primario btn-grande" disabled={!pode} onClick={comecar}>{completa ? (emAndamento ? 'Começar daqui' : 'Começar jogo') : 'Complete a escalação'}</button>
    </main>
  );
}
