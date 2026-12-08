# Vôlei Clube

App do time para usar no tablet na beira da quadra: placar, rodízio automático, estatísticas por jogadora, planilha editável, prancheta tática, substituições com as regras oficiais, resumo do jogo, elenco, uniformes e cartas das jogadoras.

Funciona **sem internet** (PWA) e guarda tudo **no próprio aparelho** (IndexedDB). Não precisa de conta.

## Como usar no tablet

1. Abra o endereço do app no navegador do tablet (Chrome no Android, Safari no iPad).
2. Toque em **Adicionar à tela inicial** / **Instalar app**.
3. Cadastre as jogadoras em **Elenco** e crie o jogo em **Novo jogo**.
4. Depois de cada jogo, toque em **Baixar backup** na tela inicial e guarde o arquivo (Drive, WhatsApp para você mesmo). Os dados ficam só no tablet.

## Como o app funciona por dentro

Tudo o que acontece no jogo vira um **evento** (ponto, giro, substituição, tempo, fim de set, ajuste de placar). Placar, rodízio, saque, estatísticas, planilha, resumo e cartas são **calculados a partir da mesma lista de eventos** (`src/domain/partida.ts`). Por isso:

- **Desfazer** é só apagar o último evento: placar, rodízio e estatísticas voltam juntos.
- Não existe número digitado em duas telas diferentes que possa divergir.
- Correções manuais da planilha são guardadas como **diferença** sobre o valor automático, então os próximos pontos continuam somando.

| Pasta | O que tem |
|---|---|
| `src/domain` | Regras do vôlei e cálculos, sem tela. Testado com Vitest. |
| `src/db` | Banco local (Dexie/IndexedDB), backup e restauração. |
| `src/telas` | Telas: início, novo jogo, jogo, planilha, resumo, prancheta, elenco, cartas. |
| `e2e/smoke.py` | Teste de ponta a ponta no navegador em tamanho de tablet. |

## Rodar no computador

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes das regras e do banco
npm run build      # gera a versão final em dist/
```

Teste de ponta a ponta (precisa de Python com Playwright e Google Chrome):

```bash
npm run build && npx vite preview --port 4173   # em um terminal
npm run e2e                                    # em outro
```

## Publicar

O workflow `.github/workflows/publicar.yml` roda os testes e publica no GitHub Pages a cada envio para a `main`. Na primeira vez, ative em **Settings → Pages → Source: GitHub Actions**. O app fica em `https://<usuario>.github.io/volei-clube/`.

## Regras implementadas

- Rodízio automático no side-out (pode desligar), giro manual, praia com alternância da dupla e aviso de troca de lado.
- Fim de set pela regra do formato (pontos, tie-break, 2 de diferença, teto), com confirmação; fim de jogo em "melhor de" ou sets fixos.
- Substituições: limite por set, titular só volta no lugar de quem a substituiu, uma volta por set.
- Líbero: só no fundo, sai sozinha ao chegar na rede, entrada automática opcional no lugar das centrais.
- Estatísticas automáticas: pontos por fundamento, tipo de ataque, assistência da levantadora em quadra, saque "em jogo", erros por motivo.
