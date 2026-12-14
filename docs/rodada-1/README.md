# Rodada 1 · Direção B no fluxo Visão geral → Quadro → editar/concluir → voltar

## O que mudou
- **Tokens**: valores de B nos três documentos (`editor.css`, `quadrinho.css`, `site.css`) e serifa comum. Isso alcança
  todas as telas, inclusive as que ainda não foram redesenhadas.
- **Visão geral** (`editor.js` `home()`, `homeArtwork()`, novo `plateSummary()`): a pintura emoldurada abre a página,
  com as cinco fases; escrita e rotinas viram placas claras; cada placa de quadro mostra as tarefas em aberto (até 2) e a meta.
- **Quadro** (`boardPage()`, `taskSection()`): cabeçalho-placa; Tarefas na coluna principal, Metas/Rotinas/Notas na lateral;
  "Nova tarefa" como ação principal; ações por item reveladas por hover ou foco do teclado em telas com ponteiro fino.
- Sem mudança em dados, RPC, autenticação, Worker, banco, rotas, rascunhos ou confirmações. Concluir continua só dentro do quadro
  (as tarefas nas placas são texto dentro do link do quadro).

## Verificação (Chromium headless; WebKit não está instalado neste ambiente, nada foi verificado em Safari/iPhone)
| Comando | Resultado |
|---|---|
| `node --test v7/tests/destinos.mjs` | 6/6 |
| `node --test v7/tests/tokens.mjs` (novo) | 4/4 |
| `node v7/tests/laboratorio/fluxo.mjs` (novo; laboratório rodando) | 19/19 em 1440 e 390 px |
| `node v7/tests/editor/contrato.mjs` (herdado) | falha com `ReferenceError: routineProposals is not defined`, **idêntico antes e depois** desta rodada: o teste recorta `editor.js` por marcadores e esse recorte já estava quebrado na base v28. Não foi silenciado nem alterado. |

Cenários do `fluxo.mjs`: rota privada sem sessão pede entrada; entrada retoma o deep link pedido; Visão geral com pintura
(3 de 5 fases) e placas; placa abre o quadro; editar título da tarefa e salvar; concluir pelo teclado (Espaço); ações do item
ocultas e reveladas pelo foco do teclado; voltar duas vezes (item → quadro → Visão geral) com a contagem da placa atualizada;
avançar; nenhum erro de página.

Falhas encontradas e corrigidas durante a rodada:
1. A gravura da abertura vazava sobre o texto: herdava `aspect-ratio` da miniatura antiga. Corrigido.
2. O texto da abertura era reposicionado pela grade compacta anterior (`display:contents`). Corrigido para todos os estados.
3. **Acessibilidade**: as ações do item não reapareciam com foco do teclado (especificidade do seletor de revelação menor que a
   do de ocultação). Pego pelo `fluxo.mjs`, corrigido.
4. Em larguras estreitas com mouse, ações ocultas deixavam um vão vertical; a ocultação agora vale só a partir de 761px.

Capturas também conferidas, sem rolagem lateral nem erro de console: 1440, 1280, 390 e 320 px, claro e escuro; Foco,
Calendário, Busca, Revisão, Meu Quadrinho, Conta, Plano e uso, falha de rede, carregando, sessão expirada e conta vazia.

## Imagens
`antes-depois-1440-*.png`, `antes-depois-390-*.png` (visão, quadro, item, visão escura), `depois-*` (placas, 1280, 320, conta vazia).
Todas com dados sintéticos do laboratório.

## Preview
```
python3 v7/tests/laboratorio/servidor.py --port 8420
```
`http://127.0.0.1:8420/entrar` → Continuar com Google → Caderno sintético A.
