import { LIMITES_FORMATO, setsParaVencer } from '../domain/formatos';
import type { Formato } from '../domain/tipos';
import { Interruptor, Segmentado, Stepper } from './comum';

export function FormatoEditor({ f, aoMudar, comNome = true }: { f: Formato; aoMudar: (f: Formato) => void; comNome?: boolean }) {
  const set = <K extends keyof Formato>(k: K, v: Formato[K]) => aoMudar({ ...f, [k]: v });
  const L = LIMITES_FORMATO;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 14px', borderRadius: 14, background: 'var(--fundo)', border: '1px solid var(--borda)' }}>
      {comNome && (
        <label className="rotulo" style={{ marginBottom: 8 }}>Nome do formato
          <input className="campo" value={f.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Torneio da liga" />
        </label>
      )}
      <div className="linha" style={{ minHeight: 56 }}>
        <span className="cresce" style={{ fontWeight: 600 }}>Tipo</span>
        <Segmentado rotulo="Tipo de disputa" valor={f.tipo} aoMudar={(v) => set('tipo', v)} opcoes={[['melhor', 'Melhor de'], ['fixo', 'Sets fixos']]} />
      </div>
      <Stepper rotulo="Número de sets" dica={f.tipo === 'melhor' ? 'Vence quem ganhar ' + setsParaVencer(f) : 'Todos os sets são jogados'} valor={f.sets} min={L.sets[0]} max={L.sets[1]} aoMudar={(v) => set('sets', v)} />
      <Stepper rotulo="Pontos por set" valor={f.pontos} min={L.pontos[0]} max={L.pontos[1]} aoMudar={(v) => set('pontos', v)} />
      <Stepper rotulo="Pontos do último set" dica={f.tipo === 'melhor' ? 'Tie-break' : 'Pode ser igual aos outros'} valor={f.pontosUltimo} min={L.pontosUltimo[0]} max={L.pontosUltimo[1]} aoMudar={(v) => set('pontosUltimo', v)} />
      <Stepper rotulo="Teto de pontos" dica={f.teto ? 'Set acaba em ' + f.teto + ' mesmo sem 2 de diferença' : 'Sem teto'} valor={f.teto ?? 0} mostrar={f.teto ? String(f.teto) : '—'} min={0} max={L.teto[1]}
        aoMudar={(v) => set('teto', v === 0 ? null : Math.max(v, Math.max(f.pontos, f.pontosUltimo)))} />
      <Stepper rotulo="Tempos por set" valor={f.tempos} min={L.tempos[0]} max={L.tempos[1]} aoMudar={(v) => set('tempos', v)} />
      {f.modalidade === 'quadra'
        ? <Stepper rotulo="Substituições por set" valor={f.substituicoes} min={L.substituicoes[0]} max={L.substituicoes[1]} aoMudar={(v) => set('substituicoes', v)} />
        : <Stepper rotulo="Troca de lado a cada" dica="pontos somados (0 = não troca)" valor={f.trocaLado ?? 0} mostrar={f.trocaLado ? String(f.trocaLado) : '—'} min={0} max={L.trocaLado[1]} aoMudar={(v) => set('trocaLado', v || null)} />}
      <div className="stepper">
        <span className="cresce" style={{ fontWeight: 600 }}>Precisa de 2 pontos de diferença</span>
        <Interruptor ligado={f.diferenca2} aoMudar={(v) => set('diferenca2', v)}>{f.diferenca2 ? 'Sim' : 'Não'}</Interruptor>
      </div>
    </div>
  );
}
