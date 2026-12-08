# Plano de testes e validações

O cronograma com datas e status está na planilha "Cronograma de testes — Vôlei Clube". Este arquivo descreve **como** cada tipo de teste é feito.

## Automáticos (rodam a cada envio no GitHub)

| Comando | O que garante |
|---|---|
| `npm run typecheck` | Código sem erros de tipo. |
| `npm test` | 52 testes das regras: placar, saque, rodízio, fim de set e de jogo (quadra e praia), teto, ajuste de placar, líbero, substituições, estatísticas automáticas, ajustes manuais, cartas e banco local (ordem dos eventos, desfazer, backup). |
| `npm run e2e` | Fluxo completo no navegador em 834×1194 (tablet em pé): cadastrar elenco, criar jogo, marcar pontos com detalhe, side-out, desfazer, recarregar sem perder dados, ajustar placar, fim de set, substituição, editar planilha, resumo, cartas e prancheta. |

## Manuais (com o time)

1. **Bancada (antes do treino):** instalar no tablet, cadastrar o elenco real, simular um set inteiro sozinho, baixar e restaurar backup, testar com o Wi-Fi desligado.
2. **Treino de quinta (10/12):** o treinador marca um coletivo real. Conferir com um placar em papel ao final de cada set.
3. **Revisão pós-treino:** comparar o papel com a planilha do app; anotar o que foi lento, confuso ou ficou errado.
4. **Jogo oficial:** usar o app no lugar do papel, mantendo o papel como reserva.

## Critérios de aceite para o jogo oficial

- Placar e sets do app iguais ao papel em todos os sets do treino.
- Nenhum ponto perdido ou duplicado; desfazer sempre volta ao estado certo.
- Marcar um ponto com detalhe em até 2 toques, sem atrasar o rali seguinte.
- Dados preservados depois de fechar o app, travar a tela e reabrir.
- Backup baixado e restaurado com sucesso.
