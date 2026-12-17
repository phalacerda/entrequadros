# Pinturas por IA · diagnóstico e contrato (rodada 1)

SHA de partida: `95fdb52a8fe786311081e82bf9c0b61111566598` (main com o redesign do PR #1 e a publicação privada do PR #2).
Branch: `feat/pinturas-ia`.

A candidata da prova anterior (Durable Object/SQLite) **não foi disponibilizada** nesta sessão. Nada dela foi reaproveitado:
nem testes, nem contratos, nem UI. Tudo abaixo foi escrito a partir do código da main e deste briefing.

## Atualização para `eq-pintura-v2` e migração 006

A documentação abaixo registra a rodada 1. Para a candidata v2, aplicam-se estas mudanças.

### Geração

* A interface envia apenas `palette` (musgo, argila ou ardosia), `intensity` (suave, equilibrada ou marcante)
  e, conforme o destino, `subject`. Um pedido novo com `motif` é inválido.
* No Meu Quadrinho, o tema é obrigatório. Na capa, o campo pode ficar vazio. O Worker aceita até
  80 caracteres em uma linha, sem controles, tabulações ou separadores U+2028 e U+2029.
  Um tema preenchido precisa conter letra ou número e manter conteúdo visual após a filtragem de comandos.
  O diálogo valida antes de reler ou descartar a prévia. O Worker recusa entrada inválida com HTTP 400 antes da reserva.
* A reserva normaliza o tema com `btrim` e verifica o comprimento e a presença de letra ou número.
  Na capa sem tema, remove a chave antes de calcular o hash e gravar. **Só nesse caso e em reserva nova**
  retorna ao Worker até 80 caracteres do nome do quadro do titular. Descrição, tarefas, metas, rotinas,
  notas, Diário e nome da obra ficam fora da geração.
* `boardCoverPrompt` usa exclusivamente o tema filtrado. Na ausência dele, usa o nome filtrado do quadro
  ou, se não houver nome aproveitável, “caderno e objetos simples de mesa”. Desenha um ou dois objetos
  em traço fino de tinta única sobre fundo pastel liso, com margem de 35% em cada borda da capa 16:9.
* `quadrinhoPrompt` usa o tema como silhueta central em guache e nanquim sobre papel creme.
  Pede 21:9 e aceita relação largura/altura de 1,70 a 2,50. A prévia acompanha a fase da obra,
  com esboço em grafite na primeira fase. Renomear após aplicar usa uma chamada separada
  a `eq_v7_art` com a versão da obra. Em caso de conflito, a pintura aplicada permanece.
* Gerar outra prévia descarta a anterior antes da nova reserva. Uma recusa por limite ou pelo provedor
  pode deixar a pessoa sem a prévia anterior. A imagem já aplicada permanece.

### Compatibilidade e reversão

A migração `006_up.sql` substitui a função da 005 e preserva as tabelas e configurações.
O teste de letra ou dígito usa a colação ICU determinística `und-x-icu`, presente no PostgreSQL 17 do
Supabase do piloto. A migração verifica a presença dessa colação antes de alterar a função. Suspenda novas gerações durante a troca coordenada de banco,
Worker e interface. O leitor aceita pedidos v1 com `motif`, inclusive com tema, e pedidos v2 sem esse campo.
A reserva de um identificador já usado na v1 compara o hash com os dados originais e não consome nova cota.
A reversão por `006_down.sql` restaura a função da 005 sem apagar pedidos ou imagens.
Mantenha a leitura compatível com ambos os formatos enquanto houver pedidos v2.

### Laboratório

O servidor local requer Python 3 e Pillow (a partir de 10.2). O provedor sintético desenha na memória
com `v7/tests/laboratorio/pinturas/gerar.py`. A capa é PNG 1344×768 e a obra é JPEG 1536×672.
O vocabulário é limitado a exemplos. Temas desconhecidos usam um caderno na capa ou um estudo botânico
na obra. As capturas demonstram o comportamento da interface. A qualidade do Gemini exige avaliação separada.
Os exemplos de texto em [prompts-exemplo.md](prompts-exemplo.md) vêm do Worker com rede simulada.

## Histórico da rodada 1

## 1. O que existe hoje (lido do código)

| Peça | Onde | Fato |
|---|---|---|
| Capa do quadro | `editor.js` `art(kind)` | Gravura SVG de traço único escolhida pelo **tipo** do quadro (`bed`, `house`, `cups`, `leaf`, `lamp`, `new`). Nada é persistido; a capa é derivada. Aparece no selo do cabeçalho (`.boardSeal`), na placa da Visão geral (`.tile .pic`) e nas escolhas de mover/buscar. |
| Obra do Quadrinho | `arte.js` `window.quadrinhoArt(stage,palette)` | Um SVG 860×400 com janela emoldurada (clip `opening`, ≈ 830×356, 2,33:1). As 5 fases (pontos 0, 1, 4, 9, 16) são desenhadas por código: 0 papel, 1 esboço de linhas, 2 planos e céu, 3 cor e primeiro plano, 4 completo com sol. Chamadores: `quadrinho.js` (Meu Quadrinho, Galeria, Diário) e `editor.js` `homeArtwork()` (Visão geral). |
| Progresso | `db/003_up.sql` `v7_accounts.paintings`, `v7_ledger`, `v7_award` | Pontos, trava diária (2/dia, 1 por família), Diário e recibos vivem no Postgres e só mudam por `eq_v7_commit`/`eq_v7_art`/`eq_v7_import`. |
| Acesso | `worker.mjs` → `public.eq_pilot_request` | Senha Basic do piloto → sessão Supabase validada em `/auth/v1/user` → HMAC `eq-pilot-v3` com a chave de admissão → `eq_private.v7_dispatch` com RLS `owner = request_uid()`. O navegador nunca toca tabela nem RPC interna. |
| Publicação | `empacotar.py` `ALLOWED`, `scripts/build_pages_release.py` | Lista fechada de arquivos do app; o Worker é um template com trocas exatas (`replace_once`). |
| Laboratório | `v7/tests/laboratorio/servidor.py` | Emula Google/Supabase/Worker em memória, só em loopback. |
| CSP | `worker.mjs` | `img-src 'self' data:`. Uma imagem privada pode ser exibida como `data:` sem afrouxar a política. |

Não há hoje nenhum ponto de cobrança: o Quadrinho é gratuito e as cotas comerciais do Plano e uso são informativas.
O único custo novo é a chamada ao Google, que esta proposta põe atrás de reserva, limites e chave de desligamento.

## 2. Arquitetura escolhida (proposta)

**Postgres existente + Worker existente. Sem binding novo de storage.**

* A **migração 005** (aditiva) cria em `eq_private` as tabelas `v7_paint_settings` (chave e limites),
  `v7_paint_requests` (pedido, estado e bytes da imagem em `bytea`), `v7_paint_applied` (capa/obra aplicada por destino),
  `v7_paint_accounts` (versão de pintura por conta), `v7_paint_receipts` (idempotência de aplicar/restaurar) e `v7_paint_usage`
  (contador global diário). Todas com RLS `owner = request_uid()`, exceto o contador global, que não guarda dado pessoal.
* O portão `eq_pilot_request` ganha as ações `eq_v7_paint_*` pelo mesmo mecanismo de patch verificado da 003,
  e desvia para um despachante novo, `eq_private.v7_paint_dispatch`. `v7_dispatch` (003/004) **não muda**.
* O **Worker** monta o prompt (template versionado no servidor), reserva no banco, chama o Gemini **só quando a reserva
  acabou de nascer**, valida a imagem e grava o resultado. A chave `GEMINI_API_KEY` é um secret do Pages e nunca sai do Worker.
* Por que não Durable Object/SQLite ou R2: Pages Advanced Mode não declara classes de DO; seria um Worker e um deploy novos.
  R2 seria um binding e uma permissão novos. O Postgres já tem dono, RLS, trava por conta e backups, e as imagens são poucas
  (limite por conta e global). Trade-off aceito: bytes de imagem no banco (≤ 4 MiB cada). Se o volume crescer, migrar
  os bytes para R2 mantendo o mesmo contrato.

Separação de chaves:
1. `EQ_PAINT_MODE` (variável do Worker): ausente ou diferente de `on` ⇒ **função desligada**; o app se comporta como antes,
   sem botão e sem capas personalizadas. Padrão: desligado.
2. `v7_paint_settings.generation_enabled` (banco): chave de **desligamento de novos pedidos**. Desligada, consultar,
   aplicar, restaurar e descartar continuam, para ninguém ficar preso numa prévia. Padrão da migração: desligado.
3. `GEMINI_API_KEY` ausente ⇒ novos pedidos recusados como indisponíveis, antes de reservar.

## 3. Contrato (ações do navegador → Worker)

Todas via `POST /api/caderno` com sessão, como as demais. Identificadores de destino são verificados **no banco**:
um `board_id` precisa existir no caderno do titular; um `painting_id` precisa ser a obra mais recente do titular.

| Ação | Argumentos | Efeito |
|---|---|---|
| `eq_v7_paint_state` | `{}` | `{enabled, generation_enabled, paint_version, limits:{account_day,used_today}, requests:[…], applied:[…]}`. Sem bytes. |
| `eq_v7_paint_generate` | `request_id, target_kind ('board'\|'quadrinho'), target_id, choice:{motif,palette,intensity}` | Reserva atômica e idempotente; uma única chamada ao provedor por `request_id`. Responde o estado do pedido. |
| `eq_v7_paint_image` | `request_id` | `{request_id,mime,width,height,data}` (base64) de uma imagem do próprio titular. |
| `eq_v7_paint_apply` | `operation_id, request_id, expected_paint_version` | Aplica a prévia pronta ao destino gravado **no pedido** (não no argumento). |
| `eq_v7_paint_restore` | `operation_id, target_kind, target_id, expected_paint_version` | Volta à pintura original do destino. |
| `eq_v7_paint_discard` | `request_id` | Prévia pronta ⇒ `discarded` e bytes apagados. Pedido incerto ⇒ `abandoned`. Pedido em andamento recente ⇒ conflito. |

Ações **internas** do Worker (nunca aceitas do navegador): `eq_v7_paint_reserve` e `eq_v7_paint_finish`.

Estados do pedido: `generating` → `ready` | `refused` | `failed`; `ready` → `discarded`; `generating` vencido (> `stale_seconds`)
é exibido como **incerto** e só sai por `discard` (→ `abandoned`). Nunca há nova chamada automática.
Se a conexão com o Google cai ou o tempo (45 s) se esgota **depois do envio**, o Worker não grava falha: o pedido continua
`generating` e vira incerto, porque o Google pode ter processado e cobrado. Falhas com resposta (429, 4xx, 5xx, recusa,
sem imagem, imagem inválida) são finais.

Limites (sintéticos no laboratório, pequenos na migração): por conta/dia (3), global/dia (30), 1 pedido em andamento por conta.
Toda reserva conta, inclusive as que falham, porque o provedor pode ter cobrado.

## 4. Fluxos

* **Quadro:** botão discreto "Personalizar pintura" no canto do selo → diálogo com pintura atual × prévia, escolhas
  estruturadas (motivo, paleta, intensidade) → Gerar prévia → Aplicar ao quadro / Descartar; se houver capa aplicada,
  "Voltar à pintura original". A capa aplicada aparece no selo e na placa da Visão geral daquele quadro apenas.
* **Meu Quadrinho:** o mesmo diálogo, a partir da obra atual. A imagem aplicada substitui só o **conteúdo da janela**;
  moldura, título, fase, pontos, Diário e trava não mudam. As 5 fases são uma adaptação determinística da mesma imagem
  (papel com um fantasma da imagem a 7% → esboço em duotom → massas em duotom → cor no centro → obra inteira).
* **Recuperação:** ao abrir a página, o estado é lido; uma prévia pronta não aplicada vira só um sinal "Prévia pronta" no
  botão, sem abrir o diálogo nem mover o foco. Respostas atrasadas são descartadas se o `request_id`, a conta ou o
  destino visível mudaram.

## 5. Modelo

`gemini-3.1-flash-lite-image` ("Nano Banana 2 Lite"). A documentação do Google (`ai.google.dev`, `aistudio.google.com`)
**não é acessível desta sessão**. Confirmado em fontes oficiais acessíveis: o ID aparece no changelog do SDK
`googleapis/python-genai` (exemplos atualizados para `gemini-3.1-flash-lite-image`); o SDK `googleapis/js-genai` descreve
`imageConfig.aspectRatio` (valores dependem do modelo, incluindo 16:9 e 21:9) e `imageConfig.imageSize` (512, 1K, 2K, 4K…).
**Não confirmado:** a lista exata de proporções e tamanhos desse modelo, o MIME de saída e o preço. O adaptador usa
`16:9` para capas e `21:9` para o Quadrinho, `1K`, e trata `400 INVALID_ARGUMENT` como erro de configuração sem nova tentativa.
Validar isso no ambiente com acesso à documentação antes de ativar.
