import { useState } from 'react';
import { adicionarEvento } from '../../db/banco';
import { jogadorasEmQuadra, setsParaVencer } from '../../domain/formatos';
import type { Estado } from '../../domain/partida';
import { podeSubstituir, situacao } from '../../domain/substituicao';
import type { Jogadora, Jogo, Lado } from '../../domain/tipos';
import { Segmentado, Stepper } from '../../ui/comum';

const nome = (porId: Record<string, Jogadora>, id: string) => `#${porId[id]?.num ?? '–'} ${porId[id]?.nome ?? '?'}`;

export function ModalSubstituicao({ jogo, e, porId, banco, aoFechar }: { jogo: Jogo; e: Estado; porId: Record<string, Jogadora>; banco: Jogadora[]; aoFechar: () => void }) {
  const [sai, setSai] = useState<string | null>(null);
  const [entra, setEntra] = useState<string | null>(null);
  const limite = jogo.formato.substituicoes;
  const chk = sai && entra ? podeSubstituir(e, limite, sai, entra) : null;
  const pos = (id: string) => e.quadra.indexOf(id) + 1;
  const confirmar = async () => {
    if (!sai || !entra || !chk?.ok) return;
    await adicionarEvento(jogo.id, { tipo: 'substituicao', sai, entra });
    setSai(null); setEntra(null);
  };
  const libero = jogo.libero;
  const fundo = e.quadra.length === 6 ? [0, 5, 4] : [];

  return (
    <div className="fundo-modal" role="dialog" aria-modal="true" aria-label="Substituição">
      <div className="painel">
        <div className="linha">
          <div className="cresce">
            <div style={{ fontSize: 22, fontWeight: 700 }}>Substituição</div>
            <div className="sub">{e.set}º set · <strong style={{ color: e.subs.length >= limite - 1 ? 'var(--laranja-texto)' : undefined }}>{e.subs.length} de {limite}</strong> usadas</div>
          </div>
          <button className="btn" onClick={aoFechar}>Fechar</button>
        </div>
        <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ color: 'var(--laranja-texto)', fontSize: 13 }}>SAI · EM QUADRA</strong>
            {e.quadra.filter((id) => id !== e.libero?.id).map((id) => {
              const s = situacao(e, id);
              return (
                <button key={id} className="chip" aria-pressed={sai === id} disabled={s.fechada} onClick={() => setSai(id)} style={{ textAlign: 'left', minHeight: 58 }}>
                  <div>{nome(porId, id)}</div>
                  <div className="sub">{s.fechada ? 'Já saiu e voltou' : s.parceira ? 'Só sai para ' + porId[s.parceira]?.nome + ' voltar' : 'Posição ' + pos(id) + ' · ' + porId[id]?.funcao}</div>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ color: 'var(--azul-texto)', fontSize: 13 }}>ENTRA · BANCO</strong>
            {banco.length === 0 && <span className="sub">Ninguém no banco.</span>}
            {banco.map((j) => {
              const s = situacao(e, j.id);
              const ok = sai ? podeSubstituir(e, limite, sai, j.id) : { ok: !s.fechada };
              return (
                <button key={j.id} className="chip" aria-pressed={entra === j.id} disabled={!ok.ok} onClick={() => setEntra(j.id)} style={{ textAlign: 'left', minHeight: 58 }}>
                  <div>{nome(porId, j.id)}</div>
                  <div className="sub">{s.fechada ? 'Já entrou e saiu' : s.parceira ? 'Só volta no lugar de ' + porId[s.parceira]?.nome : j.funcao}</div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="linha" style={{ padding: '12px 14px', borderRadius: 14, background: chk?.ok ? 'var(--laranja-fundo)' : 'var(--sup2)', border: '1px solid ' + (chk?.ok ? 'var(--laranja)' : 'var(--borda)') }}>
          <div className="cresce">
            <strong>{sai && entra ? `${porId[entra]?.nome} entra no lugar de ${porId[sai]?.nome} (posição ${pos(sai)})` : 'Escolha quem sai e quem entra'}</strong>
            <div className="sub">{chk && !chk.ok ? chk.motivo : sai && entra ? (situacao(e, entra).parceira === sai ? 'Volta da titular: fecha a troca entre as duas.' : porId[sai]?.nome + ' só poderá voltar no lugar de ' + porId[entra]?.nome) : 'Sobram ' + Math.max(0, limite - e.subs.length) + ' neste set'}</div>
          </div>
          <button className="btn btn-primario" disabled={!chk?.ok} onClick={confirmar}>Confirmar troca</button>
        </div>
        {e.subs.length > 0 && <div className="sub">Feitas: {e.subs.map((s, i) => `${i + 1}. ${porId[s.entra]?.nome} por ${porId[s.sai]?.nome}`).join(' · ')}</div>}

        {libero && e.quadra.length === 6 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--borda)', paddingTop: 12 }}>
            <div><strong style={{ fontSize: 18 }}>Líbero · {nome(porId, libero)}</strong><div className="sub">Não conta como substituição. Só entra no fundo (posições 1, 6 e 5).</div></div>
            {e.libero ? (
              <button className="btn btn-contorno" onClick={() => adicionarEvento(jogo.id, { tipo: 'liberoSai' })}>Líbero sai · volta {porId[e.libero.no]?.nome}</button>
            ) : (
              <div className="grade" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                {fundo.map((i) => {
                  const id = e.quadra[i];
                  const sacando = i === 0 && e.saque === 'nos';
                  return (
                    <button key={id} className="chip" disabled={sacando} onClick={() => adicionarEvento(jogo.id, { tipo: 'liberoEntra', no: id })} style={{ textAlign: 'left', minHeight: 64, borderColor: porId[id]?.funcao === 'Central' ? 'var(--laranja-escuro)' : undefined }}>
                      <div>No lugar de {porId[id]?.nome} · P{i + 1}</div>
                      <div className="sub">{sacando ? 'Está sacando' : porId[id]?.funcao === 'Central' ? 'Sugestão: central no fundo' : porId[id]?.funcao}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ModalAjuste({ jogo, e, aoFechar }: { jogo: Jogo; e: Estado; aoFechar: () => void }) {
  const f = jogo.formato;
  const maxSets = f.tipo === 'melhor' ? setsParaVencer(f) - 1 : f.sets - 1;
  const [v, setV] = useState({ setsNos: e.setsNos, setsEles: e.setsEles, nos: e.nos, eles: e.eles, saque: e.saque as Lado });
  const aplicar = async () => {
    // quem está fora só por causa da líbero volta para a escalação base
    const escalacao = e.quadra.map((id) => (e.libero && id === e.libero.id ? e.libero.no : id));
    await adicionarEvento(jogo.id, { tipo: 'ajuste', ...v, escalacao });
    aoFechar();
  };
  return (
    <div className="fundo-modal" role="dialog" aria-modal="true" aria-label="Ajustar placar">
      <div className="janela">
        <div><div style={{ fontSize: 22, fontWeight: 700 }}>Ajustar placar</div><div className="sub">Para corrigir ou começar a marcar no meio do jogo. Os pontos anteriores não entram nas estatísticas por jogadora. Dá para desfazer.</div></div>
        <div>
          <Stepper rotulo="Sets — nosso time" valor={v.setsNos} min={0} max={maxSets} aoMudar={(x) => setV({ ...v, setsNos: x })} />
          <Stepper rotulo={'Sets — ' + jogo.adversario} valor={v.setsEles} min={0} max={maxSets} aoMudar={(x) => setV({ ...v, setsEles: x })} />
          <Stepper rotulo="Pontos — nosso time" valor={v.nos} min={0} max={60} aoMudar={(x) => setV({ ...v, nos: x })} />
          <Stepper rotulo={'Pontos — ' + jogo.adversario} valor={v.eles} min={0} max={60} aoMudar={(x) => setV({ ...v, eles: x })} />
        </div>
        <div className="rotulo">Quem está sacando<Segmentado rotulo="Saque" valor={v.saque} aoMudar={(s) => setV({ ...v, saque: s })} opcoes={[['nos', 'Nosso time'], ['eles', jogo.adversario]]} /></div>
        <span className="sub">Quem está em cada posição se corrige na prancheta tática ("Aplicar como escalação").</span>
        <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" onClick={aplicar}>Aplicar</button>
        </div>
      </div>
    </div>
  );
}

/** Escalação e saque para começar o próximo set. */
export function PainelInicioSet({ jogo, e, porId, elenco }: { jogo: Jogo; e: Estado; porId: Record<string, Jogadora>; elenco: Jogadora[] }) {
  const n = jogadorasEmQuadra(jogo.modalidade);
  const base = e.escalacaoInicial.filter((id) => porId[id]);
  const [esc, setEsc] = useState<string[]>(base.length === n ? base : Array(n).fill(''));
  const [slot, setSlot] = useState(0);
  const [saque, setSaque] = useState<Lado>(e.saque);
  const ordem = n === 6 ? [3, 2, 1, 4, 5, 0] : [0, 1];
  const escolher = (id: string) => {
    const novo = esc.slice();
    const onde = novo.indexOf(id);
    if (onde >= 0) novo[onde] = novo[slot];
    novo[slot] = id;
    setEsc(novo);
    setSlot(ordem[(ordem.indexOf(slot) + 1) % n]);
  };
  const ok = esc.every(Boolean) && new Set(esc).size === n;
  return (
    <section className="card" style={{ borderColor: 'var(--laranja)' }}>
      <h2>Começar o {e.set}º set</h2>
      <span className="sub">Confira a escalação (veio a do set anterior) e quem saca. Toque numa posição e depois na jogadora.</span>
      <div className="quadra">
        <div className="rede">REDE</div>
        <div className="fileira" style={{ gridTemplateColumns: `repeat(${n === 6 ? 3 : 2}, minmax(0, 1fr))` }}>
          {ordem.map((i) => (
            <button key={i} className="atleta" style={{ minHeight: 80, outline: slot === i ? '3px solid var(--azul)' : undefined }} onClick={() => setSlot(i)}>
              <span className="sub">{n === 6 ? 'Posição ' + (i + 1) : 'Jogadora ' + (i + 1)}</span>
              <strong>{esc[i] ? nome(porId, esc[i]) : 'Escolher'}</strong>
            </button>
          ))}
        </div>
      </div>
      <div className="linha" style={{ flexWrap: 'wrap', gap: 8 }}>
        {elenco.filter((j) => j.id !== jogo.libero).map((j) => <button key={j.id} className="chip" aria-pressed={esc.includes(j.id)} onClick={() => escolher(j.id)}>#{j.num ?? '–'} {j.nome}</button>)}
      </div>
      <div className="rotulo">Quem saca<Segmentado rotulo="Saque" valor={saque} aoMudar={setSaque} opcoes={[['nos', 'Nosso time'], ['eles', jogo.adversario]]} /></div>
      <button className="btn btn-primario btn-grande" disabled={!ok} onClick={() => adicionarEvento(jogo.id, { tipo: 'inicioSet', escalacao: esc, saque })}>Começar {e.set}º set</button>
    </section>
  );
}
