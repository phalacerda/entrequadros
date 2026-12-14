# Diagnóstico da v28 · rodada 0 (antes de qualquer mudança visual)

Capturas da versão-base **sem alteração de código do app**, rodando no laboratório sintético
(`v7/tests/laboratorio/`). Capturas em `capturas/` (`d-` = 1440×900, `m-` = 390×844, Chromium).

## Como reproduzir o preview local
```
python3 v7/tests/laboratorio/servidor.py --port 8420
```
Abra `http://127.0.0.1:8420/entrar` → *Continuar com Google* → escolha **Caderno sintético A** (com dados e pintura em
andamento) ou **Conta nova (vazia)**. Estados: `/__lab/falha?modo=network|expirar|lento|nenhum`, `/__lab/reset`.

O que o laboratório é, e o que não é:
- Só teste, só loopback. Serve `v7/web` intacto; o `config.js` é trocado **apenas na resposta deste servidor** (o arquivo e o
  pacote de release não mudam). O login do produto continua obrigatório: o "Google" é uma página simulada com PKCE real.
- Substitui o Worker + Supabase por um estado em memória com os mesmos contratos de `/api/caderno` (`eq_read`, `eq_head`,
  `eq_v7_state`, `eq_v7_commit`, `eq_v7_restore`, `eq_v7_art`, `eq_v7_export`, `eq_v7_import`).
- A regra de pinceladas é uma **aproximação** (≤ 2/dia, uma por família, máx. 16). A regra real continua no banco
  (`db/003_up.sql`, `v7_award`) e não deve ser validada por aqui.
- O laboratório herdado (`tests/browser/ambiente.py`) não roda neste pacote: depende de `servir_worker.mjs` (ausente) e de
  PostgreSQL embarcado em `/tmp/eq-pilot-postgres-tools`. Não tentei reconstruí-lo.
- Dados: fixture `tests/base/v6.json` + itens sintéticos em `tests/laboratorio/dados.py` (nomes longos, atrasos, metas, rotinas).
- Teste seguro existente: `node --test v7/tests/destinos.mjs` → 6/6 passando.

## Inventário de rotas (do código: `destino.js`, `shell.js`, `editor.js`)
| Rota | Documento | Conteúdo |
|---|---|---|
| `/` | shell | Página pública |
| `/entrar`, `/auth/callback` | shell | Entrada Google (PKCE), retorno |
| `/quadros` | shell + iframe `quadro.html` | **Visão geral** |
| `/quadros?quadro=ID[&item=ID[&subtarefa=ID]]` | iframe | **Detalhe do quadro**, item e subtarefa (deep link) |
| `/quadros?visao=calendario[&dia=AAAA-MM-DD]` | iframe | Calendário |
| `/quadros?visao=busca[&quadro=ID]` | iframe | Buscar (global ou no quadro) |
| `/quadros?visao=revisao&quadro=ID` | iframe | Revisão do quadro (+ reflexão) |
| `/foco[?periodo=proximos]` | iframe | Foco: hoje / próximos 7 dias |
| `/quadrinho[?renomear=1]` | shell | Meu Quadrinho |
| `/diario` | shell | Diário da pintura |
| `/galeria` | shell | Galeria |
| `/conta[?secao=plano]` | shell | Minha conta · Plano e uso |

Diálogos no editor: Capturar tarefa, Mover tarefa, Gerenciar rotina, Histórico, Modelos de quadro, Escrever reflexão,
Excluir subtarefa?, Recuperar rascunho, Rascunhos desta aba, Conferir envio, confirmações de impacto.

## Pontos de maior fricção (observados nas capturas)
1. **Três sistemas de tokens**: `site.css`, `editor.css` e `quadrinho.css` declaram `--paper`, `--ink`, `--line` com
   valores diferentes (ex.: `--paper` `#fbf9f2` × `#fffef7`). Shell e iframe parecem dois produtos próximos.
2. **Telas de estado fora do app**: carregando ("Conferindo o acesso"), falha de rede e sessão expirada trocam o trilho do
   app por um cabeçalho público com rodapé e outra marca (`d-carregando`, `d-falha`, `d-expirada`). O usuário perde o lugar.
3. **Anel de foco no título** em toda troca de rota (`d-visao`, `d-quadro`, `m-visao`, e `plano-desktop.png` da referência):
   o foco programático no `h1` usa o mesmo contorno do teclado.
4. **Visão geral não prioriza o fazer**: a nota "Continuar escrevendo" ocupa o primeiro bloco; *Meus quadros* começa abaixo da
   dobra a 1440×900 e quase sai da tela no celular. Tarefas atrasadas/de hoje não aparecem na Visão geral.
5. **Quadros como coleção de cartões** com ilustração grande e uma única linha útil por cartão.
6. **Detalhe do quadro ruidoso**: 5 ações no cabeçalho + 4 ações sempre visíveis por tarefa (Mover, Vincular, Fixar, Excluir) +
   linha "Escolher para hoje"; Metas vêm antes de Tarefas; "Nova tarefa" é secundária.
7. **Deep link de item** (`d-item`, `m-item`) só rola e foca a caixa da tarefa; não há sinal de qual item foi aberto além do contorno.
8. **Celular**: a barra inferior não tem Quadros (fica em Mais/Início); no quadro a aba ativa é "Mais".
9. **Tipografia**: sem fonte própria (Georgia de sistema); títulos com tracking negativo fraco e pesos irregulares.
10. Status "Sincronizado com a conta." ocupa a primeira linha de conteúdo em todas as telas do caderno.

Preservado e funcionando: rotas, voltar/avançar, rascunhos, conta vazia (`d-vazia`), Quadrinho e fases, Plano e uso informativo.
