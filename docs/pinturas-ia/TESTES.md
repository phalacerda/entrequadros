# Pinturas por IA · matriz de testes e evidência

## Como testar a v2

Consulte o [contrato de geração](CONTRATO.md) e os [pedidos simulados](prompts-exemplo.md).
O laboratório exige Python 3 com Pillow 10.2 ou posterior, Playwright e Chromium.
Na raiz do projeto, execute `python3 -B v7/tests/laboratorio/servidor.py --port 8420`.
Em outro terminal, rode `node v7/tests/laboratorio/fluxo.mjs` e depois
`node v7/tests/laboratorio/pinturas.mjs`. Encerre o servidor ao terminar.

Para gerar capturas em uma pasta separada, use `node v7/tests/laboratorio/pinturas-capturas.mjs PASTA`
com o servidor ativo. A nova simulação desenha luminárias na capa de Casa e árvores no Quadrinho.
Confira também o campo vazio em ambos os destinos. Na capa ele deve usar Casa. Na obra ele deve
preservar a prévia e pedir um tema antes de gerar. A suíte do banco `node v7/tests/review/banco.cjs --pinturas`
inclui a migração 006, a repetição de pedidos legados e a reversão com dados das duas versões.

## Evidências históricas da primeira rodada

Todas as imagens dentro das capturas são **fixtures procedurais** (`v7/tests/laboratorio/pinturas/fixtures`), não
resultados do Gemini. Nenhuma chamada real ao Google foi feita. Só Chromium (Playwright); WebKit/Safari não estava
disponível e **não foi verificado**, nem iPhone de verdade.

### Matriz

| Suíte | Comando | Resultado |
|---|---|---|
| Worker: portão (região fixada por hash intacta) | `node --test v7/tests/worker/portao.test.mjs` | 14/14 |
| Worker: pinturas (desligado, validação, adaptador com respostas simuladas, privacidade do pedido, waitUntil, incerto) | `node --test v7/tests/worker/pinturas.test.mjs` | 11/11 |
| Destinos e tokens | `node --test v7/tests/destinos.mjs v7/tests/tokens.mjs` | 10/10 |
| Contrato do editor (domínio e ponte) | `node v7/tests/editor/contrato.mjs` | ok |
| Pacote privado (inclui `pintura-ia.js/css`) | `node scripts/check_pages_release.mjs` | ok |
| Banco descartável PG 17.12, migração 005 | `runuser -u pgtest -- env HOME=/tmp node v7/tests/review/banco.cjs --pinturas` | 16 verificações ok; hash da 005 gravado confere com o arquivo (`pinturas-ia-resultado.json`) |
| Banco descartável, suíte base | `… banco.cjs` | ok |
| Laboratório: fluxo atual com o recurso **desligado** | `node v7/tests/laboratorio/fluxo.mjs` | 19/19 (1440 e 390) |
| Laboratório: pinturas | `node v7/tests/laboratorio/pinturas.mjs` | 23/23 |

A CI de verificação (`verify.yml`) passou a rodar os testes do Worker e o laboratório de pinturas.

### Cenários do laboratório (`pinturas.mjs`)

1. Desligado: sem botão, `{enabled:false}`, geração recusada, nenhuma chamada, nenhuma leitura extra ao focar a janela.
2. Quadro: gerar, comparar, aplicar só neste quadro, aparecer na Visão geral, persistir após recarregar, restaurar; uma chamada.
3. Quadrinho: aplicar e restaurar deixam `eq_v7_state` idêntico (pinceladas, fase, eventos, trava diária) e o Diário igual;
   as miniaturas das fases já reveladas usam a mesma imagem.
4–9. Provedor recusa, sem imagem, limite, indisponível, rede, tempo: mensagem, nada aplicado, uma chamada.
10. Resposta lenta com o painel fechado: "Prévia pronta" aparece sem abrir o painel nem mover o foco.
11. Recarregar durante a geração recupera a prévia sem nova chamada.
12. Incerto: só "Conferir estado" e "Descartar tentativa"; conferir não chama o provedor.
13. Conexão perdida antes da gravação: conferir mostra que nada começou; zero chamadas.
14. Conexão perdida depois da gravação (gerar e aplicar): conferir encontra o que foi gravado; uma chamada.
15. Duas abas: clique duplo e segunda aba geram uma chamada; aplicação concorrente cai em conflito de versão.
16. Interruptor desligado: sem nova geração; restaurar continua.
17. Limite da conta (sintético, 1): recusa clara, contador visível.
18. Duas contas: B não vê, não lê a imagem, não gera no quadro de A e restaurar em B não mexe em A.
19. Privacidade: o que sairia ao provedor tem só versão do prompt, destino e as três escolhas.
20. Teclado e 390 px com toque: abrir com Enter, setas nas opções, Esc fecha e devolve o foco, sem rolagem lateral.
21. Leitura atrasada não desfaz gerar nem aplicar (achado da revisão).
22. Foco do teclado fica no painel durante e depois das ações (achado da revisão).
23. Clique duplo depois de uma recusa gera um pedido só (achado da revisão).

## Capturas (`capturas/`)

Geradas por `node v7/tests/laboratorio/pinturas-capturas.mjs`, a 2× e convertidas para WebP.

| O quê | Desktop claro | Desktop escuro | 390 claro | 390 escuro |
|---|---|---|---|---|
| Prévia da capa | `quadro-previa-desktop-claro` | `quadro-previa-desktop-escuro` | `quadro-previa-390-claro` | `quadro-previa-390-escuro` |
| Capa aplicada no quadro | `quadro-capa-aplicada-desktop-claro` | `…-desktop-escuro` | `…-390-claro` | `…-390-escuro` |
| Capa na Visão geral | `visao-geral-capa-desktop-claro` | `…-desktop-escuro` | `visao-geral-placa-390-claro` | `visao-geral-placa-390-escuro` |
| Erro (recusa do provedor) | `quadro-erro-recusa-desktop-claro` | `…-desktop-escuro` | `…-390-claro` | `…-390-escuro` |
| Prévia do Quadrinho | `quadrinho-previa-desktop-claro` | `…-desktop-escuro` | `…-390-claro` | `…-390-escuro` |
| Quadrinho aplicado | `quadrinho-aplicada-desktop-claro` | `…-desktop-escuro` | `…-390-claro`, `quadrinho-fases-390-claro` | `…-390-escuro`, `quadrinho-fases-390-escuro` |
| Resultado incerto | | | `quadro-incerto-390-claro` | |
| Uma imagem, cinco fases | `fases-musgo`, `fases-argila`, `fases-ardosia` | | `fases-musgo-390`, `fases-argila-390`, `fases-ardosia-390` (fases 1, 3 e 5) | |

## Não verificado

* Safari/WebKit e iPhone ou Android reais (só emulação de viewport e toque no Chromium).
* Leitor de tela real (verificados papéis, nomes acessíveis, `role=status` e foco; não houve sessão com NVDA/VoiceOver).
* Gemini real: formatos, proporções, MIME e preço do `gemini-3.1-flash-lite-image` (passo 0 de `ATIVACAO.md`).
* Limites do Cloudflare (CPU e `waitUntil`) no plano do piloto.
