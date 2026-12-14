# Entrequadros · base de redesign v28
Snapshot de código-fonte da candidata Plano-e-uso-02-r2, usada para o pacote de publicação v28, sem dados de contas, credenciais nem arquivos de deploy do piloto. A substituição dos hosts por domínios fictícios é intencional. Não é o pacote cifrado publicado e não é uma atualização já implementada.
- v7/web: tema, páginas, módulos, ícones e componentes.
- v7/tests: cenários e dados sintéticos. v7/db e v7/worker.mjs: contratos existentes para consulta, não executar contra produção.
- docs/referencias: Ateliê v7 e telas v28 de teste em desktop/celular. DESIGN.md: ponto de partida visual. PROMPT-CLAUDE.md: instruções completas.
- Plano e uso e Diário já estavam no piloto; pinturas IA, Arquivo, cotas ativas e assinatura não estão incluídos como recursos em produção.
- Quickstart para a parte pública: na raiz, `python3 -m http.server 8420 --bind 127.0.0.1 --directory v7/web`, depois abra `http://127.0.0.1:8420/`. O servidor estático simples não fornece as rotas privadas, sessão nem o Worker: para essa parte use um laboratório sintético. Não preencha a configuração com dados reais. As provas de navegador herdadas requerem a preparação da bancada descrita nos próprios testes.
- Teste de navegação seguro, na raiz: `node --test v7/tests/destinos.mjs`.
- Se estiver usando GitHub, mantenha o repositório privado; redesenhe em branch separada. Não vincule o repositório a deploy automático.

