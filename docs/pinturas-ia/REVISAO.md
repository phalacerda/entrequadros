# Pinturas por IA · revisão independente (rodada 3)

Uma segunda passagem do Claude, sem o contexto da implementação, leu `git diff 95fdb52..HEAD`, rodou todas as suítes
por conta própria e tentou quebrar o fluxo no laboratório (duas contas, duas abas, troca de conta durante a geração,
painel fechado, recarregar, interruptor, queda de rede antes/depois da gravação, resposta lenta, incerto).

Resultado da revisão: todas as suítes passaram (Worker 24, destinos/tokens 10, contrato do editor, pacote,
banco 16/16 com pinturas e 13/13 base, fluxo 19/19 desligado, laboratório 20/20). Nenhum problema crítico de segurança:
dono, RLS, reserva idempotente, interruptor, privacidade do prompt, logs e CSP conferidos.

| # | Achado (confirmado) | Gravidade | Correção |
|---|---|---|---|
| 1 | Uma leitura de estado já em andamento era reaproveitada depois de gerar/aplicar e sobrescrevia o que acabara de ser gravado (painel voltava a "Gerar prévia"; uma segunda geração ficava possível) | média | Leituras numeradas; toda escrita invalida as leituras começadas antes e força uma nova. Teste "leitura atrasada" |
| 2 | Foco do teclado caía no `<body>` depois de cada ação do painel | média-baixa | O painel guarda o alvo do foco: durante a espera vai para o status, depois para a ação principal. Teste "teclado" |
| 3 | O botão era refeito a cada leitura (HTML comparado com o DOM serializado) | baixa | Compara uma chave de estado em `data-paint-key` |
| 4 | Com o recurso desligado, o caderno relia o estado a cada foco da janela | baixa | Releitura no foco só quando ligado. Teste conta leituras no modo desligado |
| 5 | Clique duplo depois de uma recusa enviava dois pedidos | baixa | `busy` antes de descartar a tentativa anterior. Teste "clique duplo" |
| 6 | Mensagens ficavam velhas ("já existe uma prévia") e uma falha de imagem escondia a capa até recarregar | baixa | Mensagens valem para o estado em que foram ditas; imagem com erro é buscada de novo na leitura seguinte |
| 7 | Tempo esgotado e queda depois do envio viravam falha final, contra o contrato ("possivelmente processado é incerto") | baixa | Viram incerto, sem gravação de falha. Teste no Worker |

Também corrigido: depois de uma aplicação com resposta perdida, o painel ainda oferecia "Aplicar" para a mesma prévia.
O prazo do Google caiu de 50 s para 45 s, para caber no `waitUntil` depois da resposta de 25 s.

Plausíveis, não reproduzidos e deixados documentados: custo de CPU do base64 em planos pequenos do Worker; todas as
imagens aplicadas são baixadas ao abrir (pequeno com os limites atuais); parâmetros do modelo ainda não confirmados
(passo 0 de `ATIVACAO.md`); com `global_day=0` o contador do dia é criado com 1 (inofensivo).
