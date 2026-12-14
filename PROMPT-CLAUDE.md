# Entrequadros: redesign completo sem perder o produto

Você é responsável pelo redesign visual e de interação do Entrequadros, um app web de organização pessoal em português do Brasil. Evolua o aplicativo real desta pasta; não faça uma landing page, uma demonstração paralela ou uma reescrita de produto. Quero enxergar uma direção de arte nova e consistente em toda a experiência, com o mesmo cuidado que o Ateliê da v7 teve. Não precisa copiar a v7: preserve a identidade do ateliê e o que ela resolve, não os pixels.

## Fonte da verdade
- Este pacote traz o código-fonte da última versão confirmada do piloto, v28, recortado para o redesign. Os endereços reais do piloto e do Supabase foram substituídos por placeholders de laboratório. O piloto não deve ser acessado, ligado a este projeto ou publicado.
- Leia README.md e DESIGN.md. Compare as referências de docs/referencias com o código atual. Identifique quais são registros do produto e quais são referência de direção de arte. Dados de teste são sintéticos.
- Em v7/web você tem o HTML/CSS/JS, componentes e assets; v7/worker.mjs, v7/db e v7/tests documentam os limites que a UI não deve atravessar. Descubra as rotas e os estados no código; a lista abaixo é um mapa, não autorização para inventar navegação.
- Continuam fora do piloto: Arquivo de quadros e notas, geração de novas pinturas por IA, cobrança e aplicação de cotas. Preserve Plano e uso como informativo e preserve as pinturas e o progresso existentes. Não ligue essas frentes como parte do redesign.

## Primeira entrega: diagnóstico e direção visual
1. Rode a versão-base localmente com dados sintéticos e capture a experiência como está. Levante rotas, componentes duplicados, estados e pontos de maior fricção. Se o ambiente só permitir front-end estático, diga isso e prepare um harness exclusivamente de teste; nunca remova o login do produto para ter um preview.
2. Mostre duas direções visuais genuinamente diferentes para a mesma Visão geral e para o detalhe de um Quadro, em desktop e celular. Use os mesmos dados. Compare legibilidade, navegação, ações frequentes e coerência com o Ateliê. Recomende uma e explique quais decisões a tornam melhor. Peça minha escolha antes de espalhar uma nova aparência pelo app inteiro.
3. Após a escolha, registre tokens, regras de layout e estados dos componentes em DESIGN.md. Faça uma primeira rodada no fluxo Visão geral → Quadro → editar/concluir item → voltar. Mostre o antes/depois. Use commits separados; se estiver no GitHub, trabalhe em uma branch como redesign/claude e entregue por PR para revisão, sem merge automático.

## Escopo após aprovar a direção
- Shell e navegação (desktop e móvel), Visão geral com relação clara entre Caderno e Ateliê, Meus Quadros e detalhe. Quadros são o centro do produto: responsáveis por ações do dia a dia, com títulos e progressos legíveis sem fazer tudo parecer uma coleção de cartões.
- Estados e interações de tarefas e subtarefas, metas, rotinas, notas e vínculos, busca, calendário, foco, fixados e revisão, onde existirem. Preserve formulários, rascunhos, ações destrutivas e confirmações, voltar/avançar, deep links e foco.
- Ateliê: Meu Quadrinho, Galeria e Diário da pintura. Preserve as cinco fases, o limite e a regra atual das pinceladas, o progresso, as pinturas já existentes e sua associação com os quadros. A arte pode dar calor ao aplicativo sem competir com os controles.
- Entrada, login Google, sessão expirada, Conta, backup e Plano e uso. Preserve chaves e formatos de dados, segurança, isolamento entre contas, ações e contratos RPC, regras de sincronização e o estado realmente ativo no piloto. Não altere banco, autenticação, permissões, Worker, migrações, integrações, pagamentos ou mecanismos de publicação. Se houver uma necessidade estrutural, explique-a e peça uma decisão separada.

## Qualidade que eu quero ver
- Uma experiência editorial, calma e afiada: boa hierarquia, espaço intencional e personalidade. Evite gradiente chamativo, vidro por toda parte, decoração repetitiva e layout genérico de dashboard. Não invente medidores de produtividade ou mecânicas competitivas.
- Tipografia legível, componentes consistentes, modo claro/escuro, foco visível, navegação por teclado, contraste WCAG AA, alvos de toque confortáveis, respeito a prefers-reduced-motion. Não dependa só de cor. No celular, valide 320 e 390 px; no desktop, ao menos 1280 e 1440 px.
- Teste com dados sintéticos: vazio, carregando, falha, sessão expirada, nomes longos, navegação, criar/editar/concluir, rascunhos, arquivar apenas se já existir na base, reversão, restrições e retorno na mesma conta. Confira cada rota e cada botão alterado. Use Chromium e WebKit quando disponíveis; não diga que verificou iPhone ou Safari de verdade se só usou emulação.
- Faça três passagens por rodada: diagnosticar, implementar, verificar. Registre rotas e cenários cobertos, comandos, testes que falharam e correções. Mostre capturas antes/depois sem dados reais; dê um preview local reproduzível. Preserve a separação entre UI, dados e regras existentes.
- Não use segredos, backups, contas reais, serviços pagos, deploy, analytics ou integrações novas. Não silencie testes nem incorpore um atalho de autenticação no aplicativo. Se precisar simular, mantenha o mock exclusivamente em ambiente de teste, local e fora do caminho de release.

Comece me devolvendo o inventário curto de rotas, as duas propostas visuais e o que precisa existir no preview local. Não aprove o próprio design em meu nome.
