# Pinturas por IA · o que as pinturas de referência ensinam

Fonte: a gravura do Meu Quadrinho (`v7/web/arte.js`, paletas musgo, argila e ardósia), as gravuras das capas
(`art()` em `v7/web/editor.js`) e `DESIGN.md`. Nada de "pintura bonita": o prompt descreve o que já existe no produto.

## Observado

| Traço | Musgo | Argila | Ardósia | Vai para o prompt? |
|---|---|---|---|---|
| Papel creme com grão visível | `#f4efdf` | `#f6e9db` | `#f0ece2` | Sim, linguagem fixa e cor da paleta |
| Céu pálido, cerca de 40% da altura, só com poucas nuvens | `#d8dfcd` | `#e5c9b5` | `#c0d0d4` | Sim: "espaço negativo ~1/3" |
| Planos chapados e sobrepostos (serra distante → meio → frente) | `#b0b7a0` → `#859775` | `#c9aea5` → `#be947f` | `#a8b6b9` → `#879ca5` | Sim, valores em ordem |
| Primeiro plano é o mais escuro | `#304e40` | `#643e39` | `#334e5a` | Sim; a intensidade só muda quanto |
| Um único acento quente pequeno (sol baixo) | `#d9a151` | `#db8c4c` | `#d8a050` | Sim: "um único acento quente pequeno" |
| Hachura paralela fina seguindo a encosta | sim | sim | sim | Sim, "engraved-looking hatching" |
| Contraste baixo a médio, acabamento fosco | sim | sim | sim | Sim |
| Sem gente, letras, molduras desenhadas | sim | sim | sim | Sim, bloco de exclusões |

As capas dos quadros são gravuras de traço único sobre um tom pálido (`--p`) com tinta escura (`--q`), sem céu nem cor
cheia. Uma capa personalizada fica no mesmo lugar, mas em pintura: por isso o prompt de capa pede bordas quietas
(céu, papel ou névoa) e o motivo na área segura central.

## Preservado e não preservado

* **Preservado:** paleta (as cores exatas entram no prompt), papel com grão, planos chapados, hachura, um acento quente,
  primeiro plano escuro, muito ar no topo, ausência de texto e de pessoas.
* **Deliberadamente variável:** motivo (paisagem atmosférica, estudo botânico, estudo de formas) e intensidade
  (suave, equilibrada, marcante). Só essas três escolhas variam.
* **Não preservado:** o desenho específico da serra, da cabana, das araucárias e da janela. A moldura da janela do
  Quadrinho continua sendo desenhada pelo app, não pela imagem, e o prompt proíbe molduras e bordas.

## Destinos e recortes medidos (laboratório, Chromium)

| Recipiente | 1440 px | 1024 px | Proporção |
|---|---|---|---|
| Selo da capa no quadro (`.boardMast .boardSeal`) | 196×147 | 136×102 | 1,33 (4:3) |
| Placa na Visão geral (`.tile .pic`) | 337×121 | 225×95 | 2,4 a 2,8 |
| Janela do Quadrinho (abertura 830×356 no SVG 860×400) | 654×304 | 408×190 | 2,33 na abertura |

No celular (mesma medição): selo no quadro 320×113 (2,8) em 390 px e 302×113 (2,7) em 360 px; placa da Visão geral
328×96 (3,4) e 310×96 (3,2). Em 768 px o selo volta a 4:3.

A capa é gerada em 16:9 (1,78) e recortada com `object-fit: cover` entre 1,33 e 3,4. A interseção dos recortes é o meio de 75% da largura × 52% da
altura; o prompt pede a área segura um pouco menor (70% × 50%). O Quadrinho é gerado em 21:9 (2,33), a mesma
proporção da abertura da janela: praticamente sem recorte.
