# Rodada 3 · diálogos e Fixados

Só CSS anexado a `caderno-vistas.css`, sem mudança de JS, dados ou comportamento. A comparação é com a rodada 2
(`antes-depois-{1440,1440-escuro,390}-{novo,excluir,mover,rotina,historico,progresso,fixados}.png`).

## Verificação (Chromium headless, WebKit indisponível: Safari e iPhone reais não verificados)
| Verificação | Resultado |
|---|---|
| `node --test v7/tests/destinos.mjs v7/tests/tokens.mjs` | 10/10 |
| `node v7/tests/laboratorio/fluxo.mjs` | 19/19 |
| Rolagem lateral em 12 rotas × 320/390/1280/1440 × claro/escuro | nenhuma; nenhum erro de página |
| Diálogos abertos e fechados com Esc em 1440/390, claro/escuro | sem erro de página |
- Ajuste pedido na revisão: a gravura do cabeçalho do quadro agora fica emoldurada dentro da placa, com título e ações alinhados na mesma coluna (`antes-depois-cabecalho-quadro.png`).
