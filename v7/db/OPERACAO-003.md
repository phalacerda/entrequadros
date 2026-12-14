# Quadrinho · migração 003

## O que instalar

Aplicar `003_up.sql` integralmente, com interrupção ao primeiro erro, no projeto que já concluiu 001 → 002 → 002b. As três cópias em `tests/sql/base` servem para reproduzir o ensaio isolado. O rollout hospedado usa a 003 sobre a instalação existente. Confirme a recuperação de um backup administrativo e o funcionamento do login Google antes de habilitar o novo Worker.

O papel de migração precisa criar/alterar objetos e políticas em `eq_private`, referenciar `auth.users(id)`, administrar temporariamente os papéis existentes `eq_pilot_rpc` e `eq_pilot_gate`, conceder USAGE no esquema de pgcrypto e usar `extensions.gen_random_bytes(32)` e `extensions.hmac(bytea,bytea,text)`. A pasta de testes reproduz migrador sem SUPERUSER e sem BYPASSRLS. Os papéis que executam as RPCs continuam sem USAGE no esquema Auth. A 003 não modifica tabelas, permissões nem sessões de Auth. No host real, valide privilégios e aplicação transacional no ambiente autorizado.

A instalação preserva o RPC e suas permissões, estende a lista de ações no verificador 002b e usa o mesmo `request_uid()` nas novas políticas. Se a definição esperada divergir, o UP aborta. A 003 conserva a resposta e o mecanismo de versão do caderno. A instalação pode preceder o novo Worker. A primeira pintura só nasce após uma solicitação explícita.

## Limites e prova

O piloto antigo usa o domínio HMAC `eq-pilot-v2` para `eq_read`, `eq_head` e `eq_write`. As ações `eq_v7_*` usam `eq-pilot-v3` com os mesmos seis parâmetros SQL, mesma chave de admissão e mesmas verificações de usuário, sessão Google, expiração, bloqueio e pausa. Cada operação passa pelo Worker. O acesso do navegador às tabelas e às RPCs internas continua fechado.

A chave do **backup de arte** tem 32 bytes aleatórios próprios, gerados por pgcrypto na primeira instalação e conservados em `eq_private.v7_settings`. O valor nunca é selecionado para o navegador, nunca entra no arquivo exportado e permanece independente do segredo Basic e da admissão. Administradores, WAL e backups físicos do banco exigem proteção. Para recuperar arquivos antigos após perda de infraestrutura, é necessário restaurar essa chave privada a partir de backup administrativo. A reaplicação da 003 e o DOWN preservam a chave. Não existe rota para rotacioná-la ou redeclarar um arquivo com outra conta.

## Contrato

Todas as ações recebem JSON com forma fechada e passam por `public.eq_pilot_request`. O Worker assina a ação e os bytes dos argumentos. Tipos e exemplos do editor constam nos testes.

| Ação | Efeito |
| --- | --- |
| `eq_v7_state {}` | `art_version, today, today_count, paintings, events, next_before`. Todas as pinturas, mais novas primeiro. Diário de 32 em 32, em ordem de instante e UUID decrescentes; passar `{before: UUID}` do cursor até receber null. Um cursor de outra conta é inválido. |
| `eq_v7_state {clock:true}` | Somente dia de São Paulo e versão da arte. |
| `eq_v7_state {index:true}` | Versão do caderno e índice de navegação e próximos passos. Para caderno inexistente, versão 0 e snapshot null. Projeção explícita de quadros, tarefas/subtarefas, metas, rotinas e ciclos. Nem título nem corpo de nota entram no retorno. |
| `eq_v7_art` | `operation_id, expected_art_version, kind, title, palette`. `start` exige galeria vazia ou última pintura completa; `rename` renomeia a mais recente, preservando a paleta. Paletas musgo, argila e ardosia. Título entre 1 e 120 caracteres. |
| `eq_v7_commit` | `operation_id, expected_version, new_snapshot, commands`. Até 32 comandos explícitos de tarefa, subtarefa, meta ou rotina. A máscara do servidor admite apenas a mudança pretendida, revisão e instante do registro afetado. Campos semânticos não relacionados tornam o lote inválido, com rollback integral. A resposta contém versão do caderno, versão de arte, operation_id e a lista de créditos efetivamente gravados. |
| `eq_v7_restore` | `operation_id, expected_version, new_snapshot`. Restauração confirmada do caderno, sem créditos. A UI normaliza as cópias antigas aceitas no formato 4 antes de gravar. |
| `eq_v7_export` | Exportação de arte autenticada até 8 MiB. Inclui pinturas, diário, marcas, recibos e proprietário. Não contém textos do caderno nem credenciais. |
| `eq_v7_import` | `operation_id, expected_art_version, backup`. Exige forma, dono e assinatura válidos. Recupera em espaço de arte vazio, conservando o caderno e incorporando suas marcas atuais de forma neutra. Uma cópia idêntica é idempotente; conteúdo divergente com galeria já preenchida exige preservar a coleção atual. Não há mesclagem destrutiva. |

Conflito de versão, operação reaproveitada com outro conteúdo ou galeria divergente retornam 40001. Arquivo adulterado, de outra conta ou incompatível retorna 22023; mantém a sessão válida. Exportação/importação de arte que exceda 8 MiB retorna 54000. As verificações de acesso continuam retornando 42501. A assinatura de arquivo garante integridade, mas a pessoa responsável pela cópia deve guardar seu JSON privado como os demais backups.

## Regras de progressão

O servidor serializa gravações da mesma conta, compara a versão, confirma o caderno e decide a elegibilidade em uma transação. Mesmo UUID com os mesmos argumentos retorna o recibo original. Uma edição válida fica salva mesmo quando a obra ainda não existe, está completa ou o limite já foi atingido. O dia é obtido no PostgreSQL em America/Sao_Paulo após adquirir a trava.

Uma pintura recebe no máximo 16 créditos. Fases 0, 1, 4, 9 e 16. A conta recebe até dois créditos/dia e um por família. A ordem de um lote é tarefa, subtarefa, realização de rotina e meta, com desempate por identidade. Subtarefa compartilha a família diária com tarefa. O dia da realização precisa coincidir com o dia de servidor para render crédito. A 001 confere o ciclo e a atividade da rotina. Notas, criação de item, atualização de título e restaurações não pintam.

Uma conclusão já vista, um ciclo de rotina já marcado ou um valor de meta igual ou inferior ao maior registro prévio seguem consumidos. A observação prossegue quando o dia satura, a ação vem pela v6 ou outra pintura toma o lugar da anterior. A unidade original referencia a meta. Mudar a unidade é neutro, e o retorno à unidade original estabelece novo piso neutro. Exclusões criam marcas duráveis. O diário perde o link quando a fonte é removida ou sua identidade é reutilizada.

## Retorno e recuperação

Desligar primeiro o novo cliente/Worker ou apontar para o pacote anterior aprovado. `003_down.sql` executa **rollback preservativo**. Fecha as ações v7 no banco, conserva pinturas, eventos, recibos, chave e marcas. A antiga gravação permanece autenticada e neutra e atualiza as marcas, evitando créditos retroativos quando voltar a v7. Para retomar, aplicar novamente o UP e verificar a antiga e a nova rota. O DOWN não remove tabelas nem reabre grants das RPCs 001. Remoção física de dados constitui uma operação separada e destrutiva.

## Reprodução e limites da evidência

O teste cria e descarta apenas seu próprio cluster em loopback, usa identidades e chaves sintéticas e não recebe URL de banco externo. Requer PostgreSQL 17.12 com pgcrypto, o módulo Node `pg` e os binários initdb e pg_ctl. A partir da raiz do pacote, rode `node tests/sql/reproduzir.cjs`. `EQ_DB_DEV_MODULES` pode apontar para módulos de desenvolvimento já instalados; `EQ_PG_BIN` aponta para os binários locais. O relatório da execução está em `evidencias/banco-003.json`. O relógio sintético é injetado exclusivamente pelo administrador no banco descartável; a instalação normal não tem parâmetro nem GUC de cliente para mudar o dia. O ensaio de SQL mede PostgreSQL real; Auth hospedado, Cloudflare, rede do usuário e Safari em aparelho exigem verificações próprias.
