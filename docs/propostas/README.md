# Duas direções visuais · Visão geral e detalhe do Quadro

Mockups estáticos, **não são código do app**. Mesmos dados sintéticos (`dados.js`), mesma gravura (`v7/web/arte.js`),
mesmas ilustrações. Para abrir: `python3 -m http.server 8430 --bind 127.0.0.1` na raiz e
`http://127.0.0.1:8430/docs/propostas/a-caderno.html?tela=visao` (ou `?tela=quadro`; idem `b-parede.html`).
Capturas em `capturas/` a 1440, 1280, 390 e 320 px, claro e escuro (Chromium; WebKit não foi usado nesta rodada).
Comparativos: `capturas/comparativo-desktop.png`, `capturas/comparativo-celular.png`.

## A · Caderno com margem
Página de caderno com coluna principal e **margem** à direita. Trilho claro (papel), conteúdo em linhas pautadas.
- Visão geral: "Para hoje" (atrasadas, de hoje, rotinas pendentes) e **índice de quadros**: nome, próxima ação, contagem e
  meta em texto + barra fina. O Ateliê fica na margem como obra pequena emoldurada (fase, pinceladas, hoje 0 de 2).
- Quadro: Tarefas primeiro, **"Nova tarefa" como ação principal** e linha de adicionar; ações por item reunidas em "⋯";
  Metas, Rotinas e Notas na margem.
- Celular: barra inferior Início · **Quadros** · Foco · Ateliê · Conta; Ateliê vira faixa compacta após o título.

## B · Parede do ateliê
Mantém o trilho verde-musgo da v7 e torna a pintura a abertura.
- Visão geral: herói com a gravura grande, saudação, fase; resumos em pílulas; quadros como **placas emolduradas** com 2 tarefas.
- Quadro: cabeçalho-placa com ilustração; três colunas (Tarefas · Metas/Rotinas · Notas).
- Celular: mesma barra atual (Início, Foco, Calendário, Quadrinho, Mais).

## Comparação
| | A · Caderno com margem | B · Parede do ateliê |
|---|---|---|
| Legibilidade | Linhas com título 16 px/550, meta 13,5 px; nomes longos quebram sem cortar no celular. | Placas truncam em 2 linhas; texto menor dentro de cartões. |
| Ação frequente | Concluir/marcar a 1 toque já na Visão geral; "Nova tarefa" primária no quadro. | Herói empurra o trabalho para baixo da dobra (celular: nenhuma tarefa na 1ª tela). |
| Navegação | Quadros com contagem no trilho e na barra móvel. | Quadros só no trilho; no celular continuam em "Mais". |
| Quadros no centro | Sim: índice + "Para hoje" ocupam a coluna principal. | Não: a pintura lidera; volta a "coleção de cartões". |
| Coerência com o Ateliê | Papel creme, musgo, serifa, moldura; a arte aquece sem competir. | Máxima, mas compete com controles — o que DESIGN.md pede para evitar. |
| Contraste (AA) | Texto ≥ 4,5:1 nos dois temas; bordas de controle ≥ 3:1. | Texto ≥ 4,5:1; bordas de placa decorativas. |

## Recomendação: A
1. Coloca o que se faz todo dia (atrasadas, hoje, rotinas) acima de tudo e mantém Quadros como índice legível, não galeria.
2. Uma ação primária por tela; as ações de manutenção (mover, vincular, fixar, excluir) continuam existindo, num menu.
3. Ateliê presente em todas as aberturas, pequeno e emoldurado: convida a voltar, não distrai de formulários e listas.
4. Um único conjunto de tokens claro/escuro serve shell e iframe, resolvendo a divergência atual.

Pontos a decidir com você antes de implementar:
- Concluir direto em "Para hoje" usa a mesma ação/commit que já existe no quadro; se preferir não ampliar onde se conclui,
  essas linhas viram links para o item.
- A barra móvel troca "Calendário" por "Quadros" (Calendário fica em Início/trilho). Rotas não mudam.
- Fonte: sigo com pilha de sistema (`Iowan Old Style`/`Charter`/Georgia). Uma fonte própria exigiria incluir arquivos na lista
  `ALLOWED` de `v7/empacotar.py` — mecanismo de publicação, portanto decisão separada.
