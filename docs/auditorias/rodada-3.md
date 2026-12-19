# Entrequadros · rodada 3: salvar sem perder a confiança no que foi gravado

Base: PR #10, `1f4ccea829c566d75c8e285443054729450a7275`. Esta rodada modifica o editor e sua ponte com a conta. Sem migração, alteração de RPC/Worker, regras de planos, OAuth ou geração de imagens.

| Fluxo | O que muda |
| --- | --- |
| R3-01 · Editar/criar quadro sem modelo | Ao confirmar, nome e descrição ficam somente leitura. A folha anuncia “Salvando quadro…”, bloqueia um segundo envio, Cancelar e Escape. Falha antes de enviar devolve os campos com a seleção anterior. Se a resposta se perde, a proposta e seu ID ficam fixos: **Conferir gravação** consulta a conta antes de qualquer repetição; **Fechar** deixa claro que a gravação pode ter sido recebida. Um quadro confirmado é aberto sem depender de outra requisição de leitura. |
| R3-02 · Autosave de nota | Uma tentativa pertence a um titular, registro e revisão. Rede indisponível antes do envio, envio sem confirmação e divergência comprovada deixam de ter a mesma saída. A conferência compara o registro inteiro, incluindo ID, quadro, revisão, conteúdo, metadados e instante de atualização; considera também o avanço da versão do caderno. Uma resposta perdida seguida de alteração em outro item pode ser reconhecida sem regravar ambos. Texto digitado durante a operação fica pendente e é salvo separadamente. Em conflito, a pessoa pode conferir a versão observada (ou a ausência da nota) e decidir se quer criar **uma nova nota** com seu texto. A original não é sobrescrita. |
| R3-03 · Escape e retorno ao quadro | Escape fecha a folha intacta. Havendo alterações, explica como abandoná-las e preserva o texto; Cancelar antes do envio é explícito e não grava. Ao sair ou salvar, o foco volta ao acionador visível ou a “Opções do quadro” se seu menu foi recriado fechado. Na criação, vai ao título do quadro novo. |

## Como conferir

Na raiz, com os motores e dependências descritos na [rodada 2](rodada-2.md):

```sh
python3 v7/tests/browser/auditoria_r3.py 390 --engine chromium --out /tmp/eq-r3-chromium
python3 v7/tests/browser/auditoria_r3.py 1280 --engine webkit --out /tmp/eq-r3-webkit
```

O teste percorre a entrada da aplicação, menus, campos, botões e Escape de teclado; compara o DOM ao caderno independente no servidor em loopback. Falhas de leitura, POST recusado, POST aplicado sem resposta e alterações concorrentes são introduzidas somente na fixture sintética. Há contraprovas com texto **e revisão iguais**, mas metadados diferentes; mesmo corpo em nota de **outro ID**; movimentação; exclusão; e título alterado sem mudar o corpo. Cópias só são aceitas depois do gesto explícito. As checagens de exportação/retentativa e cancelamento da prévia de restauração seguem nesse roteiro. O CI inclui o percurso Chromium.

## Limites

- A escrita neutra existente não tem ID de operação no servidor. O resultado confirmado é a presença da versão exata do registro na conta, não a autoria forense de dois pedidos indistinguíveis. Uma ausência após avanço da conta não autoriza recriar silenciosamente um ID desaparecido.
- Há uma leitura adicional antes do autosave agregado e do salvamento manual do quadro; não se consulta a rede a cada tecla. Não há sincronização offline em segundo plano. A memória do pedido incerto dura enquanto a edição permanece aberta na mesma sessão. O mecanismo anterior de rascunhos de notas da aba continua disponível; não se promete recuperar um recibo após fechar ou recarregar o navegador.
- WebKitGTK em Linux não equivale a Safari de iPhone. Não houve aparelho físico, leitor de tela humano, conta real, serviço pago, mudança de infraestrutura nem publicação neste ensaio. A retomada da versão Pages anterior não exige rollback de banco.
