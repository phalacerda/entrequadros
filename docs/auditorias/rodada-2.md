# Entrequadros · rodada 2: continuar o trabalho num quadro cheio

Base: merge do PR #9, `7718d6c4f4a1a2f0e7d3a83976563c6e44e87f5f`. Quatro ajustes na interface existente; nenhuma mudança de banco, login, Workers, quotas, pinceladas ou DNS.

| ID | Mudança e resultado observado |
| --- | --- |
| R2-01 · Tarefas | Em **Todas**, concluir ou reabrir muda o item de grupo, mas o foco fica na caixa vizinha do grupo de origem (na próxima, ou na anterior ao chegar ao fim). Se for a última, o título do grupo vazio recebe o foco. O resultado é anunciado e **Localizar tarefa** permite reencontrar o item, inclusive fora do filtro, para conferir ou desfazer. As duas primeiras conclusões consecutivas deslocaram a rolagem **0 px** em cada uma das três larguras e nos dois motores. O ensaio incluiu Lista, Colunas, Abertas, Concluídas e o último item. |
| R2-02 · Quadro | **Ir para seção**, o primeiro controle após o título, alcança Tarefas, Metas, Rotinas e Notas sem percorrer as fichas, criar abas globais ou substituir Novo. O atalho fecha ao escolher, rola até o título e lhe transfere o foco; o próximo Tab chega ao botão de criação da própria seção. Testado com 24 tarefas, com título de quadro longo e também sem itens. A primeira caixa da fixture da R1 continuou visível nas três larguras. |
| R2-03 · Visualizar nota | A leitura usa o título completo como cabeçalho principal, com quebra de linha inclusive sem espaços e “Nota sem título” quando necessário. Os títulos Markdown ficam abaixo do título principal, sem alterar o texto salvo. Em 320 px, um título que antes era cortado coube em várias linhas na própria folha, sem aumentar a largura da página. A seleção e a posição da área de escrita foram recuperadas ao voltar; o teste alternou títulos longos, palavra contínua, título curto e vazio e reabriu a nota no tema escuro. |
| R2-04 · Escolhidas para hoje | No estado sem tarefas abertas, **Criar e escolher para hoje** guarda a tarefa no quadro escolhido e seleciona-a no navegador. Se a escrita local falhar, o recibo informa que a tarefa está guardada e oferece **Escolher esta tarefa para hoje**; repetir preserva o mesmo ID e revisão. Se o dia virar com a folha aberta, a tarefa é salva e só entra no novo dia depois de outro gesto explícito. Cancelar nada grava; a captura genérica não faz escolha e **Tirar de hoje** não conclui nem apaga. Prazo e pinceladas permanecem independentes. |

## Cobertura e reprodução

- WebKitGTK 2.54.3 e Chromium headless 158.0.8127.0: **411 verificações da R2** (68 e 69 por largura, respectivamente, em 320×844, 390×844 e 1280×900). São execuções dos mesmos critérios em diferentes ambientes, não 411 funcionalidades. Em Chromium, os compactos usaram toque emulado; os passos de teclado usaram eventos nativos nos dois motores.
- **Contraprova após a revisão cruzada:** com 800 ms de latência na gravação da tarefa A, o foco pode ir ao resumo de Mais ações da tarefa B, ao comando Vincular dentro do seu menu aberto, a um controle fora da lista ou à página que contém o editor. Nos quatro casos a confirmação não rouba o foco nem fecha o menu em uso. A revisão de A sobe exatamente uma vez. Alterar o filtro durante a gravação preserva o filtro escolhido, inclusive seu estado vazio. Se a tarefa não corresponder ao filtro, **Localizar tarefa** revela uma única caixa visível e focada na seção temporária **Tarefa fora dos filtros**, sem mudar o endereço ou as opções da lista. **Voltar aos resultados** recolhe a seção e devolve o foco ao acionador; mudar o filtro também a recolhe. A reabertura verifica a persistência (ID, estado e revisão) e o foco na ficha vizinha esperada do grupo de origem.
- Em cada execução: login de teste pela tela de entrada, perfil novo, servidor em loopback, zero gerações de imagem e zero chamadas a contas ou dados reais. As gravações de navegador e de caderno são operações separadas; uma falha local e uma virada do dia são introduzidas **só no teste**. Os JSON registram assertivas e medidas; os PNG mostram só cenários sintéticos.
- Reexecutados o roteiro R1 WebKitGTK, os testes de rotas/tokens/Worker, o contrato do editor, a compatibilidade entre cópias legadas e a validação do pacote. O CI do PR executa as jornadas preexistentes de Chromium e o mesmo roteiro R2 no Chromium fixado pela versão do Playwright do projeto. Um resultado local não substitui o resultado remoto desse CI.
- Não homologados iOS/Android físicos, Safari/Firefox, leitor de tela humano ou serviços reais. A observação do foco e da região de anúncio não equivale a um teste com VoiceOver/TalkBack.

Na raiz do repositório, com dependências de cada motor disponíveis:

```sh
for w in 320 390 1280; do
  python3 v7/tests/browser/auditoria_r2.py "$w" --engine webkit --out "/tmp/eq-r2/webkit-$w"
  python3 v7/tests/browser/auditoria_r2.py "$w" --engine chromium --out "/tmp/eq-r2/chromium-$w"
done
```

O driver Chromium usa o Playwright do CI (`NODE_PATH`); para um binário de teste local, aceita opcionalmente `EQ_TEST_CHROMIUM`. O roteiro inicia e encerra seu próprio servidor. Para publicar, exigir revisão e CI verdes e conferir o domínio após o Pages. Para recuar, reativar a publicação anterior, sem restaurar banco ou contas.
