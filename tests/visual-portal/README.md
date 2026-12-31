# Validação sintética dos portais

Inicie `node tests/visual-portal/server.mjs` na raiz do projeto. O servidor escuta apenas 127.0.0.1:5186 e bloqueia APIs; não utiliza empresas nem credenciais reais.

Com Playwright e Chromium instalados em ferramentas locais, execute `node tests/visual-portal/validate.mjs`. `JBFD_PLAYWRIGHT_MODULE` pode apontar para o index.mjs de uma instalação separada; `JBFD_VISUAL_OUTPUT` define a pasta de evidências.

A matriz cobre cinco templates, 320/390/768/1280 px, claro/escuro e textos longos: geometria dos links ativos/indisponíveis, destinos externos, foco, Escape, menus adaptativos, navegação de seções e ausência de overflow horizontal. Também verifica preferência de tema isolada por empresa e bloqueio da alternância. Não envia login, candidatura ou alteração de conta.
