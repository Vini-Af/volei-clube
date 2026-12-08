import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { db, novoId } from '../db/banco';
import { useJogadoras } from '../db/hooks';
import { descreverFormato, validarFormato } from '../domain/formatos';
import { somenteNumero } from '../domain/estatisticas';
import { FUNCOES, SITUACOES, TAMANHOS, type Formato, type Jogadora, type StatusEntrega, type Uniforme } from '../domain/tipos';
import { Icone, Segmentado, Topo } from '../ui/comum';
import { FormatoEditor } from '../ui/FormatoEditor';

type Aba = 'elenco' | 'unif' | 'fmt';

export function Elenco() {
  const [aba, setAba] = useState<Aba>('elenco');
  return (
    <main className="tela">
      <Topo voltar="/" titulo="Elenco e configurações">
        <Link className="btn btn-primario" to="/cartas">Cartas do time</Link>
      </Topo>
      <Segmentado rotulo="Seção" valor={aba} aoMudar={setAba} opcoes={[['elenco', 'Elenco'], ['unif', 'Uniformes'], ['fmt', 'Formatos de jogo']]} />
      {aba === 'elenco' && <AbaElenco />}
      {aba === 'unif' && <AbaUniformes />}
      {aba === 'fmt' && <AbaFormatos />}
    </main>
  );
}

const novaJogadora = (): Jogadora => ({ id: novoId(), num: null, nome: '', funcao: 'Ponteira', modalidades: ['quadra'], camisa: 'M', short: 'M', situacao: 'Ativa', entregas: {} });

function AbaElenco() {
  const { lista } = useJogadoras();
  const [sel, setSel] = useState<string | null>(null);
  const atual = lista.find((j) => j.id === sel) || null;

  useEffect(() => { if (!sel && lista.length) setSel(lista[0].id); }, [lista, sel]);

  const salvar = (patch: Partial<Jogadora>) => atual && db.jogadoras.update(atual.id, patch);
  const adicionar = async () => { const j = novaJogadora(); j.nome = 'Nova jogadora'; await db.jogadoras.add(j); setSel(j.id); };
  const remover = async () => {
    if (!atual) return;
    const usada = await db.eventos.filter((e) => JSON.stringify(e.ev).includes(atual.id)).count();
    if (usada) { alert('Ela já tem lances em jogos. Para tirar do time, mude a situação para "Afastada".'); return; }
    if (confirm('Apagar ' + atual.nome + '?')) { await db.jogadoras.delete(atual.id); setSel(null); }
  };
  const conflito = atual && atual.num !== null ? lista.find((j) => j.id !== atual.id && j.num === atual.num) : null;

  return (
    <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {lista.map((j) => (
          <button key={j.id} className="chip linha" aria-pressed={j.id === sel} onClick={() => setSel(j.id)} style={{ minHeight: 58, textAlign: 'left' }}>
            <span className="num" style={{ width: 32, fontSize: 26, color: 'var(--laranja-texto)' }}>{j.num ?? '–'}</span>
            <span className="cresce" style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 15 }}>{j.nome || 'Sem nome'}</span>
              <span className="sub">{j.funcao} · {j.modalidades.map((m) => (m === 'quadra' ? 'Quadra' : 'Praia')).join(' e ')}</span>
            </span>
            <span className="pilula" style={{ background: j.situacao === 'Ativa' ? '#0F2A1C' : 'var(--laranja-fundo)', color: j.situacao === 'Ativa' ? '#86EFAC' : 'var(--laranja-texto)' }}>{j.situacao}</span>
          </button>
        ))}
        <button className="btn btn-contorno" onClick={adicionar}><Icone nome="mais" /> Adicionar jogadora</button>
      </div>

      {atual ? (
        <section className="card" key={atual.id}>
          <div className="grade" style={{ gridTemplateColumns: '2fr 1fr' }}>
            <label className="rotulo">Nome no app
              <input className="campo" defaultValue={atual.nome} onChange={(e) => salvar({ nome: e.target.value })} />
            </label>
            <label className="rotulo">Número
              <input className="campo num" inputMode="numeric" pattern="[0-9]*" maxLength={2} value={atual.num ?? ''} style={{ fontSize: 22, borderColor: conflito ? 'var(--laranja)' : undefined }}
                onChange={(e) => { const t = e.target.value.replace(/[^0-9]/g, ''); salvar({ num: t === '' ? null : somenteNumero(t, 2) }); }} />
            </label>
          </div>
          {conflito && <div className="aviso" role="alert">O número {atual.num} já é da {conflito.nome}.</div>}
          <div className="rotulo">Posição
            <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
              {FUNCOES.map((f) => <button key={f} className="chip" aria-pressed={atual.funcao === f} onClick={() => salvar({ funcao: f })}>{f}</button>)}
            </div>
          </div>
          <div className="rotulo">Joga
            <div className="linha" style={{ gap: 8 }}>
              {(['quadra', 'praia'] as const).map((m) => {
                const on = atual.modalidades.includes(m);
                return <button key={m} className="chip" aria-pressed={on} onClick={() => { const mods = on ? atual.modalidades.filter((x) => x !== m) : [...atual.modalidades, m]; if (mods.length) salvar({ modalidades: mods }); }}>{m === 'quadra' ? 'Quadra' : 'Praia'}</button>;
              })}
            </div>
          </div>
          <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="rotulo">Camisa
              <div className="linha" style={{ gap: 4 }}>{TAMANHOS.map((t) => <button key={t} className="chip cresce" style={{ padding: 0 }} aria-pressed={atual.camisa === t} onClick={() => salvar({ camisa: t })}>{t}</button>)}</div>
            </div>
            <div className="rotulo">Short
              <div className="linha" style={{ gap: 4 }}>{TAMANHOS.map((t) => <button key={t} className="chip cresce" style={{ padding: 0 }} aria-pressed={atual.short === t} onClick={() => salvar({ short: t })}>{t}</button>)}</div>
            </div>
          </div>
          <div className="rotulo">Situação
            <div className="linha" style={{ gap: 8 }}>{SITUACOES.map((s) => <button key={s} className="chip cresce" aria-pressed={atual.situacao === s} onClick={() => salvar({ situacao: s })}>{s}</button>)}</div>
            <span className="sub">Lesionada ou afastada não aparece para escalar no Novo jogo.</span>
          </div>
          <button className="btn btn-perigo" onClick={remover}>Apagar jogadora</button>
        </section>
      ) : <div className="vazio">Adicione a primeira jogadora.</div>}
    </div>
  );
}

const ESTADOS: Record<StatusEntrega, { cor: string; ic: string; label: string; prox: StatusEntrega }> = {
  ok: { cor: 'var(--verde)', ic: '✓', label: 'Entregue', prox: 'parcial' },
  parcial: { cor: 'var(--amarelo)', ic: '–', label: 'Falta peça', prox: 'falta' },
  falta: { cor: 'var(--vermelho)', ic: '✕', label: 'Não entregue', prox: 'ok' }
};

function FotoUniforme({ blob, rotulo, aoEscolher }: { blob?: Blob; rotulo: string; aoEscolher: (f: File) => void }) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <label style={{ height: 190, borderRadius: 14, border: '2px dashed var(--borda)', background: 'var(--sup2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--suave)', cursor: 'pointer', overflow: 'hidden', position: 'relative' }}>
      {url ? <img src={url} alt={rotulo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <><Icone nome="camera" tam={30} /><span style={{ fontSize: 13, fontWeight: 600 }}>{rotulo}</span></>}
      <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && aoEscolher(e.target.files[0])} />
    </label>
  );
}

/** Reduz a foto para caber bem no banco do aparelho. */
async function reduzir(f: File, lado = 1200): Promise<Blob> {
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b || f), 'image/jpeg', 0.82));
  } catch { return f; }
}

function AbaUniformes() {
  const uniformes = useLiveQuery(() => db.uniformes.toArray(), []) || [];
  const { lista } = useJogadoras();
  const ativas = lista.filter((j) => j.situacao !== 'Afastada');
  const salvarU = (id: string, patch: Partial<Uniforme>) => db.uniformes.update(id, patch);
  const ciclar = (j: Jogadora, u: Uniforme) => {
    const atual = j.entregas[u.id] || 'falta';
    db.jogadoras.update(j.id, { entregas: { ...j.entregas, [u.id]: ESTADOS[atual].prox } });
  };
  return (
    <>
      <section className="card">
        <h2>Nossos uniformes</h2>
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          {uniformes.map((u) => (
            <div key={u.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="grade" style={{ gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <FotoUniforme blob={u.fotoFrente} rotulo="Foto da frente" aoEscolher={async (f) => salvarU(u.id, { fotoFrente: await reduzir(f) })} />
                <FotoUniforme blob={u.fotoCostas} rotulo="Foto das costas" aoEscolher={async (f) => salvarU(u.id, { fotoCostas: await reduzir(f) })} />
              </div>
              <div className="linha">
                <input type="color" value={u.cor} aria-label={'Cor de ' + u.nome} onChange={(e) => salvarU(u.id, { cor: e.target.value })} style={{ width: 44, height: 44, border: 0, background: 'transparent', padding: 0 }} />
                <input className="campo" value={u.nome} aria-label="Nome do uniforme" onChange={(e) => salvarU(u.id, { nome: e.target.value })} />
              </div>
              <input className="campo" value={u.uso} aria-label="Quando usar" placeholder="Quando usar" onChange={(e) => salvarU(u.id, { uso: e.target.value })} />
              <button className="btn btn-perigo" onClick={() => confirm('Apagar ' + u.nome + '?') && db.uniformes.delete(u.id)}>Apagar uniforme</button>
            </div>
          ))}
        </div>
        <button className="btn btn-contorno" onClick={() => db.uniformes.add({ id: novoId(), nome: 'Novo uniforme', cor: '#94A3B8', uso: '' })}><Icone nome="mais" /> Cadastrar uniforme</button>
      </section>

      {uniformes.length > 0 && (
        <section className="card">
          <div className="linha" style={{ flexWrap: 'wrap' }}>
            <h2 className="cresce">Entrega de uniformes</h2>
            {Object.values(ESTADOS).map((s) => <span key={s.label} className="linha sub" style={{ gap: 6 }}><span style={{ width: 14, height: 14, borderRadius: 999, background: s.cor }} />{s.label}</span>)}
          </div>
          <div className="rolagem-x">
            <div style={{ minWidth: 420 }}>
              <div className="tab-linha tab-cab" style={{ gridTemplateColumns: `minmax(130px, 1.6fr) 60px 60px repeat(${uniformes.length}, minmax(80px, 1fr))` }}>
                <div style={{ textAlign: 'left' }}>Jogadora</div><div>Camisa</div><div>Short</div>
                {uniformes.map((u) => <div key={u.id}>{u.nome}</div>)}
              </div>
              {ativas.map((j) => (
                <div key={j.id} className="tab-linha" style={{ gridTemplateColumns: `minmax(130px, 1.6fr) 60px 60px repeat(${uniformes.length}, minmax(80px, 1fr))`, minHeight: 52, alignItems: 'center' }}>
                  <div className="linha" style={{ gap: 8 }}><span className="num" style={{ width: 26, fontSize: 19, color: 'var(--laranja-texto)' }}>{j.num ?? '–'}</span><strong>{j.nome}</strong></div>
                  <div style={{ textAlign: 'center' }}>{j.camisa}</div><div style={{ textAlign: 'center' }}>{j.short}</div>
                  {uniformes.map((u) => {
                    const s = ESTADOS[j.entregas[u.id] || 'falta'];
                    return (
                      <div key={u.id} style={{ display: 'flex', justifyContent: 'center' }}>
                        <button onClick={() => ciclar(j, u)} aria-label={`${u.nome} de ${j.nome}: ${s.label}. Toque para mudar`} title={s.label} style={{ width: 48, height: 48, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ width: 32, height: 32, borderRadius: 999, background: s.cor, boxShadow: 'inset -4px -4px 0 rgba(0,0,0,.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0A0F1A', fontWeight: 900 }}>{s.ic}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function AbaFormatos() {
  const formatos = useLiveQuery(() => db.formatos.toArray(), []) || [];
  const [editando, setEditando] = useState<Formato | null>(null);
  const erros = editando ? validarFormato(editando) : [];
  const tornarPadrao = async (f: Formato) => {
    await db.transaction('rw', db.formatos, async () => {
      for (const o of formatos.filter((x) => x.modalidade === f.modalidade)) await db.formatos.update(o.id, { padrao: o.id === f.id });
    });
  };
  return (
    <>
      <span className="sub">Os formatos aparecem no Novo jogo. O padrão já vem marcado.</span>
      {formatos.map((f) => (
        <div key={f.id} className="card" style={{ flexDirection: 'row', alignItems: 'center', borderColor: f.padrao ? 'var(--laranja)' : undefined }}>
          <span className="pilula" style={{ background: 'var(--sup2)', color: f.modalidade === 'quadra' ? 'var(--laranja-texto)' : 'var(--azul-texto)', width: 64, textAlign: 'center' }}>{f.modalidade === 'quadra' ? 'QUADRA' : 'PRAIA'}</span>
          <div className="cresce"><strong>{f.nome}</strong><div className="sub">{descreverFormato(f)}</div></div>
          <button className="btn" onClick={() => setEditando({ ...f })}>Editar</button>
          <button className={f.padrao ? 'btn btn-primario' : 'btn'} aria-pressed={!!f.padrao} onClick={() => tornarPadrao(f)}>{f.padrao ? 'Padrão' : 'Tornar padrão'}</button>
        </div>
      ))}
      {editando ? (
        <section className="card">
          <Segmentado rotulo="Modalidade" valor={editando.modalidade} aoMudar={(m) => setEditando({ ...editando, modalidade: m })} opcoes={[['quadra', 'Quadra'], ['praia', 'Praia']]} />
          <FormatoEditor f={editando} aoMudar={setEditando} />
          {erros.map((e) => <div key={e} className="aviso">{e}</div>)}
          <div className="grade" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <button className="btn btn-perigo" onClick={async () => { if (confirm('Apagar ' + editando.nome + '?')) { await db.formatos.delete(editando.id); setEditando(null); } }}>Apagar</button>
            <button className="btn" onClick={() => setEditando(null)}>Cancelar</button>
            <button className="btn btn-primario" disabled={erros.length > 0} onClick={async () => { await db.formatos.put(editando); setEditando(null); }}>Salvar</button>
          </div>
        </section>
      ) : (
        <button className="btn btn-contorno" onClick={() => setEditando({ id: novoId(), nome: '', modalidade: 'quadra', tipo: 'melhor', sets: 3, pontos: 25, pontosUltimo: 15, diferenca2: true, teto: null, tempos: 2, substituicoes: 6, trocaLado: null })}>
          <Icone nome="mais" /> Novo formato
        </button>
      )}
    </>
  );
}
