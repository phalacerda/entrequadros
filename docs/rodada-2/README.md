# Rodada 2 · Direção B nas demais telas

Foco, Calendário, Busca, Revisão, Meu Quadrinho, Diário, Galeria, Conta, Plano e uso, entrada e telas de erro/sessão.
Somente CSS anexado a `caderno-vistas.css`, `quadrinho.css` e `site.css` (nenhum arquivo novo, para não mexer na lista de
empacotamento). Sem mudança em JS, dados, RPC, autenticação, Worker, banco ou rotas.

## Capturas antes/depois
`antes` = `main` servido pelo mesmo laboratório sintético; `depois` = este ramo. Dados sintéticos, Chromium headless.
`antes-depois-1440-*.png` (reduzidas à metade) e `antes-depois-390-*.png` para: foco, calendario, busca, revisao,
quadrinho, diario, galeria, conta, plano, entrar, falha (rede fora), expirada (sessão encerrada).

## Verificação (Chromium headless; WebKit não está instalado aqui, nada foi verificado em Safari/iPhone)
| Verificação | Resultado |
|---|---|
| `node --test v7/tests/destinos.mjs v7/tests/tokens.mjs` | 10/10 |
| `node v7/tests/laboratorio/fluxo.mjs` | 19/19 (1440 e 390 px) |
| Rolagem lateral: 12 rotas × 320/390/1280/1440 px × claro/escuro, mais `/entrar` | nenhuma; nenhum erro de página |
| Estados falha de rede, carregando e sessão expirada | capturados, sem erro de página |

Falha encontrada e corrigida: em Foco, "Datas anteriores" perdeu a seta de abrir quando o resumo virou `display:flex`;
a seta voltou em CSS, com rotação desligada em `prefers-reduced-motion`.
