# Pinturas por IA · ativação, custo e reversão

Este PR **não ativa nada**. A migração não foi aplicada ao piloto. Nenhuma variável, secret ou binding foi criado.
Nenhuma chamada real ao Google foi feita. Cada passo abaixo é separado, reversível e depende de aprovação explícita.
Em nenhum passo a chave aparece em chat, repositório, navegador ou log.

## Interruptores

| Camada | Onde | Padrão | Efeito quando desligado |
|---|---|---|---|
| `EQ_PAINT_MODE` | variável do Pages (produção) | ausente | O app se comporta exatamente como antes: sem botão, sem capas personalizadas; as ações de pintura respondem `{enabled:false}` ou 403. |
| `generation_enabled` | `eq_private.v7_paint_settings` | `false` | Novos pedidos são recusados (`disabled`). Consultar, aplicar uma prévia já pronta, descartar e restaurar continuam. |
| `GEMINI_API_KEY` | secret do Pages (produção) | ausente | Novos pedidos são recusados como indisponíveis **antes** de reservar; não conta limite. |

A geração só acontece com os três ligados.

## Passo 0 · Conferir o modelo (antes de tudo)

Num ambiente com acesso a `ai.google.dev` (bloqueado na sessão que preparou este PR), confirmar para
`gemini-3.1-flash-lite-image`: proporções aceitas (o adaptador pede `16:9` para capas e `21:9` para o Quadrinho),
`imageSize` `1K`, MIME de saída e preço por imagem. Se 21:9 não for aceito, trocar em `paintTargets` do `v7/worker.mjs`
para a proporção suportada mais larga **e** ajustar a tolerância de proporção (5%) no mesmo objeto; os testes
`v7/tests/worker/pinturas.test.mjs` cobrem os dois destinos. Não trocar de modelo sem nova aprovação.

## Passo 1 · Ensaio em banco descartável (já feito neste PR)

```bash
runuser -u pgtest -- env HOME=/tmp node v7/tests/review/banco.cjs --pinturas
```

Resultado registrado em `v7/tests/review/pinturas-ia-resultado.json` (PostgreSQL 17.12 embarcado, 16 verificações).

## Passo 2 · Migração 005 no piloto (precisa de aprovação)

Aplicar `v7/db/005_up.sql` como o papel dono das migrações anteriores, numa transação, depois de um backup.
Ela é aditiva: cria tabelas em `eq_private`, funções `v7_paint_*` com dono `eq_pilot_rpc` e acrescenta sete ações ao
portão `eq_pilot_request` pelo mesmo patch verificado da 003. Não altera tabelas, funções ou dados existentes.
A geração nasce desligada (`generation_enabled=false`).

Permissões criadas: `execute` nas funções `v7_paint_*` só para `eq_pilot_rpc` (o `v7_paint_purge` não é concedido a ninguém);
RLS forçada com `owner = request_uid()` em todas as tabelas por conta. Conferência pós-aplicação:

```sql
select generation_enabled, account_day, global_day, stale_seconds, max_bytes from eq_private.v7_paint_settings;
select count(*) from pg_proc where pronamespace='eq_private'::regnamespace and proname like 'v7_paint_%';
```

## Passo 3 · Secret e variável (precisa de aprovação)

O próprio titular cadastra a chave, de forma interativa, sem colar em lugar nenhum:

```bash
npx wrangler pages secret put GEMINI_API_KEY --project-name <projeto-do-piloto>
```

Depois, `EQ_PAINT_MODE=on` como variável de produção do Pages e uma nova publicação pelo fluxo já aprovado
(`docs/PUBLICACAO.md`). Com a geração ainda desligada no banco, o botão aparece e o painel explica que novas prévias estão
pausadas: é o momento de conferir a interface no piloto sem gasto.

## Passo 4 · Validação de custo (precisa de aprovação)

1. Baixar os limites: `update eq_private.v7_paint_settings set account_day=1, global_day=3;`
2. Ligar a geração: `update eq_private.v7_paint_settings set generation_enabled=true;`
3. Com a conta do titular, gerar **uma** prévia de capa e **uma** do Quadrinho.
4. Conferir no painel de faturamento do Google o custo real das duas chamadas e comparar com o preço publicado.
   Conferir também o log do Worker: só linhas `{"event":"eq_paint","outcome":…,"error":…,"ms":…}`.
5. Só então decidir limites definitivos (pequenos). Não há preço comercial nem cota comercial neste PR.

## Reversão (do mais leve ao mais forte)

1. **Parar novos pedidos na hora:** `update eq_private.v7_paint_settings set generation_enabled=false;`
   Nada some; capas aplicadas continuam e podem ser restauradas.
2. **Esconder a função:** remover `EQ_PAINT_MODE` e publicar. O app volta ao comportamento anterior; dados preservados.
3. **Remover a chave:** `npx wrangler pages secret delete GEMINI_API_KEY --project-name <projeto-do-piloto>`.
4. **Fechar o portão:** aplicar `v7/db/005_down.sql`. Desliga a geração e retira as sete ações do portão; preserva todas as
   tabelas e imagens para auditoria ou reativação (reaplicar `005_up.sql` reabre).
5. Apagar dados de pintura definitivamente **não** está automatizado e exige decisão separada.

## Pendências e imagens não usadas

* Um pedido `generating` que passa de `stale_seconds` (180 s) aparece como **incerto**: a pessoa só pode conferir ou
  descartar (vira `abandoned`). Nunca há nova chamada automática. Se o Worker gravar o resultado depois, ele é guardado
  e aparece como prévia pronta; se o pedido já foi abandonado, o resultado tardio é recusado.
* Queda de conexão ou tempo esgotado depois do envio ao Google também deixa o pedido incerto (não é falha final).
  Se o Worker for encerrado antes de gravar, o mesmo acontece: a imagem se perde, mas pode ter sido cobrada.
* `max_bytes` aceita até 8 MiB no banco, mas o Worker recusa imagens acima de 4 MiB e a leitura de imagem tem teto de
  8 MiB em base64: não suba `max_bytes` acima de 4 MiB sem mudar também o Worker.
* Prévias prontas não aplicadas e pedidos presos são limpos só por um administrador:
  `select eq_private.v7_paint_purge(interval '7 days');` — apaga os bytes de prévias prontas não aplicadas mais antigas
  que o intervalo e marca como `abandoned` pedidos presos há mais de um dia. Imagens aplicadas nunca são apagadas.
  Não há agendamento: a periodicidade é uma decisão sua.
* Métricas mínimas, sem conteúdo privado:

```sql
select day, status, error_code, count(*) from eq_private.v7_paint_requests group by 1,2,3 order by 1 desc;
select day, used from eq_private.v7_paint_usage order by day desc limit 14;
select count(*) filter (where image is not null) as imagens_guardadas,
       pg_size_pretty(sum(octet_length(image))) as bytes from eq_private.v7_paint_requests;
```
