# Identidade do Entrequadros
- Produto: organização pessoal por quadros. Caderno é o espaço para fazer e organizar; Ateliê é onde o progresso ganha forma. O Ateliê ajuda a voltar ao produto; Quadros continuam sendo o centro.
- Referência aprovada: Ateliê v7, papel creme, verde-musgo, serifas editoriais, arte emoldurada, poucos detalhes decorativos e progressão acolhedora. Preservar a sensação; há liberdade para repensar o visual inteiro.
- Prioridade: ações mais usadas legíveis e próximas do conteúdo. A pintura pode organizar a abertura e dar identidade, mas não deve virar distração em formulários ou listas.
- Manter pt-BR e a linguagem do produto: Visão geral, Caderno, Ateliê, Meu Quadrinho, Galeria, Diário da pintura, Plano e uso.
- As imagens em docs/referencias são referência anterior, não a especificação do redesign; algumas capturas registram estados de carregamento de teste.
- Repense cores/tipografia/material com tokens semânticos e estados pareados nos temas. Registre decisões novas neste documento, com contraste e comportamento responsivo.


---

## Direção escolhida: B · Parede do ateliê (rodada 1, dez/2026)
A pintura emoldurada abre a Visão geral; quadros são placas emolduradas; trilho verde-musgo da v7 mantido.
Proposta e comparação: `docs/propostas/`. Diagnóstico da v28: `docs/diagnostico/`. Antes/depois: `docs/rodada-1/`.

### Tokens (mesmos valores nos três documentos)
O app tem três documentos com nomes de variável próprios. Os valores são iguais e o teste `v7/tests/tokens.mjs` impede
divergência. Novos tokens só de B vivem em `caderno-vistas.css` (`--frame`, `--plate-shadow`, `--radius-plate`).

| Papel | Claro | Escuro | `editor.css` | `quadrinho.css` (moldura) | `site.css` (público) |
|---|---|---|---|---|---|
| Fundo (parede) | `#efe9da` | `#1d221e` | `--canvas` | `--paper` | `--paper` |
| Superfície (passe-partout) | `#fbf7ec` | `#272e28` | `--paper` | `--card` | `--surface` |
| Tinta | `#24302a` | `#ecefe6` | `--ink` | `--ink` | `--ink` |
| Tinta suave | `#55604f` | `#c6ccbd` | `--muted` | `--soft` | `--muted` |
| Linha | `#d8cfb8` | `#414b41` | `--line` | `--line` | `--line` |
| Musgo (ação principal) | `#2c4f3c` | `#a9cfa4` | `--green` | `--green` | `--moss` |
| Sobre musgo | `#fffdf2` | `#15251b` | `--greenText` | `--light` | `--onmoss` |
| Lavado (seleção, fundo da arte) | `#e4e5d2` | `#323d33` | `--side`/`--sel` | `--wash`/`--tint` | `--wash` |
| Prazo próximo | `#8a5a12` | `#e6be76` | `--gold` | `--gold` | — |
| Atraso / erro | `#8c2f22` | `#ffb3a6` | `--error` | — | `--danger` |
| Foco | `#1c6a96` | `#8fd0ff` | `--focus` | `--focus` | `--focus` |
| Trilho | `#21392d` | `#121a15` | — | `--rail` | — |
| Moldura | `#6d5a3c` | `#a08a64` | `--frame` | — | — |

Tipografia: serifa `'Iowan Old Style','Charter','Source Serif Pro',Georgia,serif` (só fontes do sistema; fonte própria exige
mudar `ALLOWED` em `v7/empacotar.py`, decisão separada). Sem serifa: pilha do sistema. Títulos 500, tracking −0,01 a −0,02em.

### Contraste (WCAG AA, calculado)
| Par | Claro | Escuro |
|---|---|---|
| Tinta sobre fundo | 11,3:1 | 13,9:1 |
| Tinta suave sobre superfície / fundo / lavado | 6,2 / 5,5 / 5,2:1 | 8,5 / — / 6,9:1 |
| Prazo próximo sobre superfície | 5,5:1 | 8,0:1 |
| Atraso sobre superfície | 7,7:1 | 8,1:1 |
| Texto do botão principal | 9,0:1 | 9,3:1 |
| Foco sobre fundo | 4,9:1 | 9,7:1 |
| Trilho: texto / texto suave | 10,6 / 6,1:1 | — |
Borda da caixa de marcar usa tinta suave (6,2:1), acima do mínimo de 3:1 para controles. Estados não dependem só de cor:
atraso e prazo levam texto, fases da pintura levam "Fase n de 5", tarefa concluída leva risco e rótulo "Reabrir".

### Regras de layout
- **Placa**: superfície + linha 1px + raio 4px + `--plate-shadow` (sem sombra no escuro). Usada na abertura, nas placas de
  quadros, no cabeçalho do quadro e nas colunas. Nada de vidro, gradiente ou sombra difusa.
- **Visão geral**: título e ações → abertura (pintura emoldurada 1,2fr | texto 1fr; uma coluna abaixo de 650px) →
  escrita e rotinas em placas → Meus quadros (3 colunas ≥ 810px, 2 até 650px, 1 abaixo).
- **Placa de quadro**: ilustração 118px, nome em serifa 25px, contagem de tarefas abertas, até 2 tarefas por prazo (cada
  título em no máximo 2 linhas, com reticências) e a meta em andamento. A placa inteira é um único link; não há controles dentro dela.
- **Quadro**: cabeçalho-placa com a gravura emoldurada dentro dela (moldura 1px + passe-partout 4px, 4:3, 130–200px) à esquerda e título serifa 36–52px e ações em pílulas 40px na mesma coluna; abaixo de 560px a gravura vai para o topo, emoldurada com 16px de margem → Fixados → colunas
  Tarefas 1,7fr | Metas, Rotinas e Notas 1fr (≥ 1100px), uma coluna abaixo. "Nova tarefa" é a ação principal.
- **Celular**: barra inferior atual (Início, Foco, Calendário, Quadrinho, Mais). Validado em 390 e 320 px sem rolagem lateral.

### Estados dos componentes
| Componente | Estados |
|---|---|
| Abertura do Ateliê | carregando (moldura vazia), vazio (tela em branco, fase 1), atual (gravura + 5 fases), completa, falha (botão "Tentar novamente") |
| Ação por item (mover, vincular, fixar, excluir) | ponteiro fino ≥ 761px: oculta até hover **ou foco do teclado** dentro do item; fixado continua visível; toque/estreito: sempre visível |
| Botão principal | musgo, pílula 40px; hover escurece; foco 2–3px `--focus`; desabilitado 60% |
| Caixa de marcar tarefa | alvo 44px; borda tinta suave; marcada = musgo com ✓; rótulo "Concluir/Reabrir …" |
| Título da rota | recebe foco programático ao navegar (contorno visível só com teclado, comportamento herdado mantido) |
| Movimento | transições ≤ 150ms; `prefers-reduced-motion` remove transições das ações e placas |

### Rodada 2 · demais telas (só CSS, anexado aos arquivos existentes) — aprovada pela dona do projeto em 14/12/2026
- **Foco**: "Escolhidas para hoje", "Vencem hoje" e "Datas anteriores" viram placas; Hoje/Próximos 7 dias é uma pílula
  segmentada com o período atual em musgo. "Datas anteriores" mantém a seta de abrir (desenhada em CSS, gira 90° ao abrir).
- **Escolher tarefa existente**: a folha do Foco mantém o seletor nativo e a confirmação “Escolher para hoje”.
  A busca opcional compara trechos do título e do quadro, sem diferenciar maiúsculas e acentos. Até nove opções, o foco
  inicial continua no seletor. A legenda abaixo dele mostra a opção inteira mesmo em 320 px; cada controle tem alvo de
  pelo menos 44 px e o estado sem resultados oferece “Limpar busca”. A consulta termina com a folha, sem mudar a tarefa.
- **Calendário**: folha do mês e agenda em placas. **Busca**: campo em pílula com contorno de foco no conjunto; resultados em
  placa. **Revisão**: cabeçalho e seções em placas.
- **Ateliê (Meu Quadrinho, Diário, Galeria) e Conta / Plano e uso**: painéis, pinturas, linhas do diário, itens da coleção e
  seções da conta como placas (raio 4px, `--plate-shadow`); botões em pílula ≥ 40px; títulos em serifa peso 500.
  Plano e uso continua informativo, sem mudança de texto nem de comportamento.
- **Entrada, sessão encerrada e erro** (`site.css`): o conteúdo vira uma placa sobre o fundo de lona; botões em pílula ≥ 44px.
  O botão "Continuar com Google" mantém o estilo atual (marca de terceiro).

### Página inicial pública (`/`, sem sessão) · EQ-2026-12-17-02
Módulo próprio: `v7/web/pagina-inicial.js` (marcação + comportamento, importa `arte.js` e `icones.js`) e
`v7/web/pagina-inicial.css` (tokens locais no escopo `.hpPage`). `shell.js` só chama `homeMarkup()`/`mountHome()`; quem
tem sessão continua indo direto para `/quadros`. Todos os exemplos são sintéticos (nenhum dado de conta).
- **Cabeçalho**: marca + âncoras (Quadros `#caderno`, Dia a dia `#vistas`, Ateliê `#atelie`, Privacidade e dados
  `#privacidade`) a partir de 880px; abaixo disso só marca e "Entrar". Âncoras e pílulas com alvo ≥ 44px.
- **Abertura**: “Cada parte da vida num *quadro*.” acompanha uma folha de demonstração em papel, com o selo
  “Exemplo fictício · Sem conta. Nada é salvo.”. A tarefa “Trocar o filtro da torneira” (quadro Casa) aparece junto à gravura
  do Meu Quadrinho. **Concluir tarefa** revela o rio: de 3 para 4 pinceladas em 16, da fase 2 para a 3, em musgo.
  O resultado é explicado na mesma folha, com um único anúncio; repetir o gesto não soma, e o botão mantém o foco.
  A partir de 880 px, apresentação à esquerda e folha à direita; abaixo disso, título, folha e ações na mesma coluna.
  “Abrir meu caderno” e “Explorar funcionalidades” continuam independentes da demonstração.
- **01 Quadros (`#caderno`)**: lista de abas (`role=tablist`, tabindex móvel; setas, Home e End com volta) com os cinco
  quadros iniciais e um painel de anatomia com os quatro pilares: Tarefas e subtarefas (Lista/Colunas), Metas, Rotinas,
  Notas · Fixados · Vínculos. Pilares em duas colunas ≥ 720px.
  No exemplo **Quarto**, o Fixado “Medidas da janela” traz largura e altura legíveis sem abrir a nota. O fundo lavado,
  o filete musgo e a serifa distinguem o bilhete de um botão; as medidas passam para duas linhas quando necessário.
  Os números vêm do mesmo registro fictício que compõe a nota integral, no quarto pilar. Sem o par válido de medidas,
  o cabeçalho mostra só o título do fixado. Os outros quatro quadros e a página de entrada não mudam.
- **02 Dia a dia (`#vistas`)**: grade 2×2 (uma coluna abaixo de 720px) com Foco, Calendário, Buscar e Revisão. Cada
  amostra é decorativa (`aria-hidden`); o parágrafo abaixo carrega o sentido.
- **03 Ateliê (`#atelie`)**: faixa de parede (`--wash`). Ateliê ao vivo (uma coluna abaixo de 900px): 5 fases (0/1/4/9/16 pinceladas) × 3 paletas
  (Musgo, Argila, Ardósia) como grupos de rádio nativos; a troca redesenha a arte, o nome, o texto, a barra e avisa por
  `role=status`. Três placas: sem sequências, Diário da pintura e Galeria, Pinturas por IA (marcada "Em teste", pois nasce
  desligada; o texto fala em "limite diário de prévias por conta" sem número, já que a cota é configurável).
- **04 Conta e dados (`#privacidade`)**: quatro placas (entrada com Google, cópias em JSON, o que fica fora da IA, qualquer
  tela) e o fecho com os cinco medalhões pastel e os botões `/quadros` e `/entrar`.
- **Contraste e selos**: selos SVG sempre sobre a placa pastel clara (`--tint`, borda #cfc8b0); texto nunca em `--ink`
  sobre pastel. Texto ≥ 4,5:1 e bordas/controles ≥ 3:1 nos dois temas (medido em 320/390/1280/1440); a borda dos rádios
  do Ateliê usa `--hp-control-line` (#827a63 no claro) para passar de 3:1 sobre `--wash`. Nesta página a marca e o link do
  rodapé ganham alvo de 44px (regra com `:has`, sem tocar nas outras telas).
- **Movimento**: transições curtas; `prefers-reduced-motion` remove todas. Sem rolagem lateral em 320px.
- As regras antigas da página inicial em `site.css` (`.hero`, `.desk`, `.volume`, `.collection`, `.boardShelf`) ficaram sem
  uso e podem sair numa limpeza à parte.

### Primeiro acesso e Reinício de conta · EQ-2026-12-18-01
Primeiro acesso (`.paPage`, conta com versão 0): marcação em `v7/web/primeiro-acesso.js` (importa `icones.js`), estilo em
`v7/web/primeiro-acesso.css`. A lógica, os estados, as validações e as RPCs são as do Codex; o polimento mudou só estrutura
visual, classes e textos de apoio. A página segue o tema do sistema (tokens de `:root`), como `/` e `/entrar`.
- **Cabeçalho da jornada**: "Passo N de 4" (texto exato), trilha editorial de 4 barras (`ol` com `aria-current="step"`,
  "✓" nos passos feitos, rótulos ocultos visualmente até 560px), título serifa 500 e texto de apoio. O foco
  programático no `h1` não mostra anel. Navegação inferior com filete: "Voltar" em contorno, ação principal musgo à direita
  (ícones só decorativos). Alerta e status somem vazios e viram placa discreta (filete vermelho ou musgo) quando há texto.
- **Passo 1 · Quadros**: cinco placas com selo (`--tint` + borda #cfc8b0) e uma linha de apoio. A placa inteira é o rótulo;
  o checkbox mantém nome acessível igual ao nome do quadro. Marcado: borda musgo dupla e selo "✓" (não depende de cor);
  desmarcado: selo em cinza e borda `--pa-line` ≥ 3:1. 5 colunas a partir de 1080px, 3 de 720 a 1079px e 2 de 561 a 719px.
  Até 560px cada placa vira uma linha (selo à esquerda).
- **Passo 2 · Outros quadros**: pílulas de sugestão (≥ 44px; "+" vira "✓" com fundo `--wash` quando já adicionada), placa
  "Criar um quadro" e prateleira "Seus quadros" (`#pa-list`) com etiqueta "Padrão" (contorno) ou "Novo" (musgo), descrição
  escapada e "Remover" em contorno. Duas colunas a partir de 900px.
- **Passo 3 · Tarefas e metas**: abas em pílula que quebram linha (nome longo inteiro, sem rolagem lateral em 320px); o
  texto da aba é só o nome do quadro. Painel com "No quadro" + nome em serifa, lista com marcador de tipo (círculo para
  Tarefa, quadrado para Meta, mais etiqueta escrita) e estado vazio. Placas Tarefa e Meta lado a lado ≥ 720px; em cada uma a
  "Sugestão em 1 clique" fica numa caixa tracejada, separada dos campos por "ou escreva a sua".
- **Passo 4 · Quadrinho**: arte em passe-partout (moldura `--pa-frame`, respiro `--wash`) com legenda "Prévia · Fase N de
  5 · nome da fase"; fases e paletas como rádios nativos em pílula (≥ 44px, borda ≥ 3:1, `:focus-visible`, amostra de cor na
  paleta). Uma nota fixa separa a prévia do começo real: "sua pintura começa na Fase 1, com 0 de 16 pinceladas". Ao lado:
  "Sua pintura" (paleta, nome e sugestões) e "Seu caderno" (quadros escolhidos e contagem de quadros, tarefas e metas).
- **Restauração no Passo 4**. A jornada consulta a coleção ao entrar no último passo. Se a leitura falhar,
  o Passo 3 mantém os dados e permite tentar novamente. Quando a coleção está vazia, uma placa abaixo da prévia
  permite escolher a cópia de pinturas e diário desta conta antes de criar o caderno. O diálogo mostra o arquivo
  e as contagens para confirmação. Em até 440px, os botões ficam empilhados. O servidor verifica a assinatura.
  A restauração grava a coleção na conta mesmo antes de concluir o caderno. Se houver uma obra em andamento,
  a janela mostra a paleta e a fase reais (limiares de 0, 1, 4, 9 e 16 pinceladas). O título e o progresso substituem
  os controles de prévia e criação. Se a última obra estiver concluída, uma placa indica quantas obras permanecem
  na Galeria e os controles permitem configurar a próxima pintura.
- **Reinício em `/conta`** (dentro de `.q7App`, claro e escuro): seção e diálogo como placas (raio 4px, linha 1px, título
  serifa). Botão de abrir em contorno vermelho; `#reset-summary` vira placa de papel (some vazia); o primeiro aviso tem
  filete vermelho e peso 600, os dois seguintes ficam em texto suave e orientam a restauração no Passo 4. A confirmação é um bloco tátil ≥ 44px (borda ≥ 3:1,
  vermelha quando marcada, anel de foco). "Apagar tudo e recomeçar" usa `--pa-danger` (#8c2f22 no claro, #ffb3a6 com texto
  escuro no escuro); desabilitado fica tracejado com texto suave, sem depender de opacidade. Alvos de 44px.
- **Medidas** (320/390/1280/1440, claro e escuro): texto ≥ 4,5:1, controles, bordas e selos ≥ 3:1, alvos ≥ 44px (marca,
  link do rodapé e "Sair" via `:has(.paPage)`), sem rolagem lateral. `prefers-reduced-motion` remove as transições. Sem
  sequências, Arquivo, planos ou números de cota.

### Fora do redesenho
Arquivo de quadros e notas, cobrança e cotas continuam fora do piloto e não foram ligados. A geração de pinturas por IA
existe no código (seção abaixo), mas nasce desligada e não foi ativada no piloto.

### Rodada 3 · diálogos e Fixados (só CSS em `caderno-vistas.css`) — aprovada pela dona do projeto em 14/12/2026
- **Diálogos do caderno** (Novo, Mover, Excluir, Gerenciar rotina, Histórico): moldura de placa (raio 4px, linha 1px,
  sombra só no claro); título em serifa 500; ações em pílula ≥ 40px. O botão secundário ganha linha e fundo papel no hover.
  "Excluir" continua em `--error` com texto papel (7,7:1).
- **Fixados**: chips em pílula com 32px de altura (44px em toque), com a linha mais escura no hover.
- Verificados em 1440 e 390 px, claro e escuro. Mais destinos (celular) e Atualizar progresso já seguiam a direção e não mudaram.

### Pinturas por IA (feat/pinturas-ia) — aguardando aprovação; desligada por padrão
- **Onde:** no cabeçalho do quadro, "Personalizar" é mais uma pílula de `.heroActions` (40px, 13px, tinta, `--paper`,
  linha 1px); no Meu Quadrinho fica sob a barra de pinceladas. Com uma prévia pronta, a borda vira musgo (e, no
  Quadrinho, aparece "Prévia pronta"); nada abre sozinho.
- **Painel:** placa da Direção B (raio 4px, linha 1px) igual em `quadro.html` e `/quadrinho`, sem herdar
  `.q7App dialog`/`button`; cada documento mapeia os próprios tokens (`--pd-*`), então o painel claro do Ateliê não
  herda a tinta do sistema escuro. Título em serifa; "Pintura atual" e "Prévia" lado a lado (empilhadas abaixo de 560px).
  Depois, o campo "Tema da imagem" e dois grupos de rádio: Paleta (com amostras) e Intensidade. Não há grupo "Motivo":
  o tema escrito decide o assunto. Região `role=status` para estados e erros. Só uma ação primária por estado.
- **Tema da imagem:** no Meu Quadrinho é obrigatório ("Tema da imagem", `required`, placeholder "Ex.: árvores, natureza…").
  Na capa é opcional ("Tema da imagem (opcional)", placeholder "Ex.: luminárias, livros…"): o placeholder é curto para caber
  em 320px e uma linha de ajuda abaixo do rótulo (`.paintHint`, 12,5px, tinta suave, ligada por `aria-describedby`)
  diz que, em branco, a capa usa o nome do quadro. Tema inválido (vazio no Quadrinho, mais de 80 caracteres, quebra de linha,
  controle ou texto que parece comando) mostra `#paintSubjectError` logo abaixo do campo (13px/600, cor de erro de cada tema),
  `aria-invalid` com borda e filete de 3px na cor de erro, e devolve o foco ao campo; o erro some ao corrigir.
- **Campos:** rótulo igual à legenda dos grupos (13px/700); caixa ≥ 40px (44px em toque), fundo do papel, raio 6px,
  borda ≥ 3:1; foco com `--focus`; `readonly` (enquanto gera) em fundo lavado e borda tracejada. "Nome da pintura"
  aparece no Quadrinho com a prévia pronta.
- **Rodapé fixo:** primária musgo + secundária com linha à esquerda, "Descartar" como ação de texto à direita, na mesma
  ordem do Tab. Abaixo de 560px vira grade: duas colunas de 380 a 560px ("Descartar" e ações sozinhas na linha inteira)
  e uma coluna abaixo de 380px. O painel reserva `scroll-padding-bottom` calculado pela altura do botão (40px; 44px em
  toque) para o foco nunca ficar sob o rodapé.
- **Dois estilos, um por destino:** a capa do quadro é gravura editorial monoline, traço vazado sobre fundo pastel
  chapado, como as gravuras que já ilustram os quadros; a obra do Meu Quadrinho é pintura em guache e nanquim que se
  revela em cinco fases. Os dois não se misturam: a capa não vira pintura e a obra não vira gravura.
- **Capa aplicada:** imagem com `object-fit: cover` no selo do cabeçalho e, na Visão geral, com passe-partout de 6px na
  cor do quadro; os demais quadros mantêm a gravura. A imagem é decorativa (`alt=""`): o nome do quadro continua sendo o
  texto.
- **Quadrinho:** a imagem ocupa só a abertura da janela; moldura, peitoril e grão continuam da gravura. Cinco fases da
  mesma imagem: papel com fantasma a 7% → esboço (bordas em duotom tinta/papel) → massas posterizadas em duotom
  pinho/névoa → cor no centro por máscara radial → imagem inteira; a prévia mostra a fase atual, nunca a obra completa
  antes da Fase 5. O título da obra mantém a serifa itálica e "Renomear" (ícone + texto, ≥ 40px) fica na mesma linha;
  abaixo de 360px desce para a linha seguinte. Sem animação; `prefers-reduced-motion` só desliga o indicador de espera.
- Verificado em 1440, 1280, 390, 346–350 (toque) e 320px, claro e escuro e sistema escuro × app claro, em Chromium,
  com imagens procedurais do laboratório (`v7/tests/laboratorio/pinturas/gerar.py`), não do Gemini.
