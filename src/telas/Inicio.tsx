import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db, eventosDoJogo, exportarTudo, importarTudo } from '../db/banco';
import { calcularJogo, useJogadoras } from '../db/hooks';
import { Icone } from '../ui/comum';

export function Inicio() {
  const nav = useNavigate();
  const { lista, porId } = useJogadoras();
  const jogos = useLiveQuery(async () => {
    const js = await db.jogos.orderBy('criadoEm').reverse().toArray();
    return Promise.all(js.map(async (j) => ({ j, evs: await eventosDoJogo(j.id) })));
  }, []);
  const arquivo = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');

  const baixarBackup = async () => {
    const dados = await exportarTudo();
    const url = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'volei-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); URL.revokeObjectURL(url);
    setMsg('Backup baixado. Guarde o arquivo no Drive ou mande para você mesmo.');
  };
  const restaurar = async (f: File) => {
    try {
      if (!confirm('Restaurar o backup substitui todos os dados deste aparelho. Continuar?')) return;
      await importarTudo(JSON.parse(await f.text()));
      setMsg('Backup restaurado.');
    } catch (e) { setMsg('Não deu para restaurar: ' + (e as Error).message); }
  };

  return (
    <main className="tela">
      <header className="topo">
        <div className="topo-titulo"><h1 style={{ fontSize: 24 }}>Vôlei Clube</h1><span className="sub">Placar, estatísticas e elenco · funciona sem internet</span></div>
      </header>

      <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <button className="btn btn-primario btn-grande" onClick={() => nav('/novo')} disabled={lista.length < 2}><Icone nome="mais" /> Novo jogo</button>
        <Link className="btn btn-grande" to="/elenco">Elenco e configurações</Link>
        <Link className="btn btn-grande" to="/cartas">Cartas do time</Link>
        <Link className="btn btn-grande" to="/prancheta"><Icone nome="prancheta" /> Prancheta</Link>
      </div>

      {lista.length < 2 && (
        <div className="aviso">Comece cadastrando as jogadoras em <Link to="/elenco">Elenco</Link>. Depois é só criar o jogo.</div>
      )}

      <section className="card">
        <h2>Jogos</h2>
        {!jogos ? <span className="sub">Carregando…</span> : jogos.length === 0 ? (
          <div className="vazio">Nenhum jogo ainda.</div>
        ) : jogos.map(({ j, evs }) => {
          const { d } = calcularJogo(j, evs, porId);
          const e = d.estado;
          const fim = e.encerrado;
          return (
            <Link key={j.id} to={fim ? `/jogo/${j.id}/resumo` : `/jogo/${j.id}`} className="linha" style={{ padding: '10px 12px', borderRadius: 14, background: 'var(--sup2)', border: '1px solid var(--borda)', color: 'var(--texto)', minHeight: 64 }}>
              <div className="cresce" style={{ display: 'flex', flexDirection: 'column' }}>
                <strong>vs {j.adversario || 'Adversário'}</strong>
                <span className="sub">{new Date(j.data + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} · {j.formato.nome} · {j.modalidade === 'praia' ? 'Praia' : 'Quadra'}</span>
              </div>
              <span className="num" style={{ fontSize: 28 }}>{e.setsNos} × {e.setsEles}</span>
              <span className="pilula" style={{ background: fim ? 'var(--sup)' : 'var(--laranja)', color: fim ? 'var(--suave)' : 'var(--sobre-laranja)' }}>{fim ? (e.setsNos > e.setsEles ? 'Vitória' : e.setsNos < e.setsEles ? 'Derrota' : 'Encerrado') : 'Em andamento'}</span>
            </Link>
          );
        })}
      </section>

      <section className="card">
        <h2>Backup</h2>
        <span className="sub">Os dados ficam só neste aparelho. Baixe um backup depois de cada jogo para não perder nada se o tablet for formatado.</span>
        <div className="linha" style={{ flexWrap: 'wrap' }}>
          <button className="btn" onClick={baixarBackup}>Baixar backup</button>
          <button className="btn" onClick={() => arquivo.current?.click()}>Restaurar backup</button>
          <input ref={arquivo} type="file" accept="application/json" hidden onChange={(ev) => ev.target.files?.[0] && restaurar(ev.target.files[0])} />
        </div>
        {msg && <span className="sub" role="status">{msg}</span>}
      </section>
    </main>
  );
}
