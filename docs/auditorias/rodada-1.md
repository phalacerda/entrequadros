# Entrequadros · Rodada 1 — da auditoria ao navegador

**Base:** `35dd4cb` (PR #8). Alteração de interface; não há nova migração nem mudança de API. A moldura, os papéis e as gravuras da Direção B continuam em uso. As verificações abaixo são do laboratório local com identidades e dados sintéticos, não do site em produção.

| Achado | O que mudou | Como conferir |
|---|---|---|
| A01 · Cópias | Na Conta, cada JSON explica exatamente o que guarda. Nenhum inclui os arquivos das imagens de IA. O primeiro acesso identifica qual cópia assinada aceitar; reiniciar não é necessário para ver as limitações. | Ler os dois blocos antes de qualquer download; A página pública também distingue o histórico das imagens e não promete exportação integral. Protocolos de restauração mantidos. |
| A02 · Visão geral | Abaixo da próxima ação, os primeiros cartões agora são quadros reais. Pintura, rotinas e última nota continuam na página. O cartão da pintura ocupa menos espaço no celular. | Em 390×844, o primeiro quadro começa a 233 px do topo do editor; antes, a 987 px. Sem conteúdo de exemplo adicionado ao caderno real. |
| A03 · Quadro | A capa vira um selo compacto no celular. Revisar e a capa de IA continuam acessíveis; gestão e fixados ocupam uma linha quando recolhidos. Expandir não remove a confirmação de exclusão. | Em Casa, a primeira caixa de tarefa vai de 511 a 555 px no editor de 730 px; antes começava a 788 px. |
| A04 · Primeiro acesso | Atalho “Ir à pintura” antes dos formulários opcionais, proteção contra perda de rascunho e confirmação final acessível no rodapé móvel. | Percorrer sem tarefa ou meta, testar rascunho não adicionado, avançar, voltar e verificar que a conta continua vazia até a confirmação. |
| A05 · Novo | Inclui “Nova rotina”. Fora do quadro há uma única escolha de destino; dentro dele, o editor recebe o quadro atual. | Testar da Visão geral e de Casa. A criação continua usando o editor de rotinas existente. |
| A06 · Tarefas | Abrir e concluir permanecem na linha; mover, vincular, fixar e excluir estão em “Mais ações”, com nome acessível da tarefa. O menu elimina a antiga transição de opacidade e notas/metas aparecem imediatamente ao receber foco. | Abrir por Enter, conferir os quatro comandos totalmente visíveis sem esperar e fechar com Esc: o foco volta ao acionador. Não é necessário passar o mouse. |
| A07 · Navegação | A busca aparece no menu do Caderno e em “Mais” no celular. O destino “Quadros” agora situa quem está dentro de um quadro sem criar uma sexta aba. | Abrir busca na Galeria e na Conta. Em busca restrita ao quadro, entrar no resultado e voltar: termo, escopo e foco no resultado são recuperados sem publicar o termo na URL. |
| A08 · Foco | “Escolher tarefa existente” lista quadro e título sem sair de Hoje. Se não houver tarefa aberta para escolher, há caminho para criar uma. | Escolher e retirar: a tarefa continua aberta e volta a estar disponível. Usa a seleção diária local já existente; não regrava a tarefa. |
| A09 · Pintura | Comparação lado a lado no celular; Aplicar prevalece e aplica a prévia exibida. Ao editar ou reverter tema, paleta e intensidade, texto e ações se atualizam juntos sem repetir anúncio a cada letra. A tela explica o consumo de uma nova geração. Nos aparelhos mais estreitos o rodapé não cobre a imagem. | Abrir em 320 e 390, gerar com provedor falso, descartar, gerar, aplicar e restaurar. Conferir que só os dois comandos de geração acionaram o provedor do laboratório. |
| A10 · Galeria | O quadro em andamento aparece separado da coleção, com miniatura, fase e progresso. Sem obra, há caminho para começar. Obras concluídas continuam na coleção, com o tratamento anterior de títulos repetidos. | A 0 e 7 pontos, não há obra na coleção; a 16, a obra aparece na coleção e não na área de andamento. |
| A11 · Agenda e revisão | O dia inclui contagem inclusive quando vazia. Há atalhos de foco do calendário à agenda e de volta à data. A reflexão identifica Notas do quadro como destino, não o Diário da pintura. | Selecionar dia, usar os dois atalhos e conferir o foco. Na revisão ler o destino e, se o quadro estiver vazio, a orientação para começar. |
| A12 · Página pública | As cinco opções são apresentadas como sugestões, não imposições; abaixo de 880 px, demo do Ateliê e privacidade têm atalhos explícitos junto aos CTAs; de 880 px em diante, no cabeçalho. | Abrir sem login e verificar as âncoras em 820, 821, 879 e 880 px. |
| A13 · Plano | Identidade e cópias precedem o plano; a chamada distingue o que vale hoje das hipóteses futuras. | Não existe checkout nem bloqueio de organização novo; preços, limites e cobrança não foram alterados. |
| A14 · Acessibilidade | Título estrutural no editor de notas sem expor o texto; alvos de 44 px nas ações compactas, foco de teclado, quebra de títulos e ajustes para zoom. | Teclado, escuro e reflow no roteiro abaixo. A suíte não substitui leitura por uma pessoa usando VoiceOver ou TalkBack. |

## Resultado medido no laboratório

44 testes de rotas, tokens de interface e Worker passaram; os contratos do editor, compatibilidade de cópias e o empacotamento também. Cada jornada a seguir foi executada de ponta a ponta em um perfil isolado, sem erro JavaScript, rejeição não tratada nem erro de console detectado. As posições são relativas ao editor, dentro da moldura do aplicativo.

| Largura | Verificações aprovadas | Início do primeiro quadro (px) | Primeira caixa de tarefa (px) | Preferência de movimento reduzido vista pelo navegador |
|---:|---:|---:|---:|---|
| 320 | 68 | 278 | 535–579 | sim |
| 390 | 68 | 233 | 511–555 | sim |
| 1280 | 67 | 217 | 512–556 | sim |

A largura de 320 px também foi verificada com o navegador a 200% (160 CSS px): não houve rolagem horizontal na página do quadro. No celular de 390×844, “Criar meu caderno” ocupou y=792–836, acima do limite inferior. Os títulos longos da fixture foram lidos integralmente do DOM sem alargar a página.

Também confirmei, em um cenário direcionado a 390×844, que aplicar com um tema novo digitado aplica a prévia anterior de fato: identidade do pedido preservada e cota inalterada. Essa checagem adicional faz parte do roteiro abaixo.

## Reproduzir

```sh
node --test v7/tests/destinos.mjs v7/tests/tokens.mjs v7/tests/worker/portao.test.mjs v7/tests/worker/pinturas.test.mjs
node v7/tests/editor/contrato.mjs
node v7/tests/review/compatibilidade.mjs
node scripts/check_pages_release.mjs
# Em Linux com as dependências do driver WebKitGTK do repositório:
python3 v7/tests/browser/auditoria_r1.py 320
python3 v7/tests/browser/auditoria_r1.py 390
python3 v7/tests/browser/auditoria_r1.py 1280
```

O roteiro aceita um diretório de evidências como segundo argumento e salva capturas e resultados por largura. As expectativas da suíte Chromium para as ações de tarefa e o destaque de Aplicar foram atualizadas para o novo comportamento, sem retirar as verificações funcionais. Chromium não estava disponível na máquina local; é preciso confirmar o CI do PR. Safari/iPhone físico, Firefox, VoiceOver e TalkBack não foram testados. Nenhuma conta real foi aberta, nenhum pagamento ou geração do Google foi feito.

## Passagem de publicação

Usar esta candidata somente depois de revisão e CI verdes. A camada alterada é estática; não executar SQL, mudar login, alterar quotas, religar a senha do antigo piloto ou trocar DNS. Manter as configurações e o Worker de produção e registrar o identificador da versão anterior do Pages. Após publicar, verificar a página pública no domínio próprio, o CTA de login e a entrega dos ativos novos; os fluxos autenticados devem usar conta de teste autorizada. Se houver regressão, reativar o deploy anterior do Pages ou reverter os commits: **não** restaurar o banco nem reiniciar contas.
