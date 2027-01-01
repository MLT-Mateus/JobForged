# Validação sintética dos portais

Inicie `node tests/visual-portal/server.mjs` na raiz do projeto. O servidor escuta apenas 127.0.0.1:5186 e bloqueia APIs; não utiliza empresas nem credenciais reais.

Com Playwright e Chromium instalados em ferramentas locais, execute `node tests/visual-portal/validate.mjs`. `JBFD_PLAYWRIGHT_MODULE` pode apontar para o index.mjs de uma instalação separada; `JBFD_VISUAL_OUTPUT` define a pasta de evidências.

A matriz cobre cinco templates, 320/390/768/1280 px, claro/escuro e textos longos: geometria dos links ativos/indisponíveis, destinos externos, foco, Escape, menus adaptativos, navegação de seções e ausência de overflow horizontal. Também verifica preferência de tema isolada por empresa e bloqueio da alternância. Não envia login, candidatura ou alteração de conta.

Para testar envio completo sem contas reais: execute candidate-server.mjs na porta local 5187 e candidate-journey.mjs com a mesma instalação Playwright. APIs sintéticas isoladas por x-jbfd-fixture exercitam os componentes reais: cadastro, confirmação, login, upload, consentimento, falha 503, nova tentativa e candidatura registrada. Quatro cenários combinam celular/desktop e claro/escuro. Não há envio de e-mail nem gravação nos ambientes.

Para banners e botões, execute interaction-server.mjs (127.0.0.1:5189) e interaction-journey.mjs. A matriz cobre cinco templates, quatro larguras e dois temas, scroll, destinos externos, controle manual do carrossel, ausência de colisão entre CTA e setas, opções sem ação, movimento reduzido e pausa/retomada temporizada. Todos os dados são sintéticos e APIs externas de aplicação ficam bloqueadas.

Para o cabeçalho simplificado, rode `profile-chrome.mjs` com o servidor da porta 5186: 40 combinações de largura/tema/perfil e dois casos com tema bloqueado. Verifica Entrar flutuante, único Perfil, ausência de atalhos duplicados no cabeçalho, painel por perfil, notificações e tema legível em Preferências. `destination-server.mjs` (5188) + `destination-journey.mjs` validam escolha explícita, campos condicionais, HTTPS e scroll. `interaction-journey.mjs` também confere que apagar o endereço opcional mantém o campo obrigatório visível.

O acesso do visitante possui uma faixa no fluxo em celular ou janela baixa. Execute `mobile-access.mjs` com o servidor da porta 5186: cinco layouts, quatro larguras retrato/desktop e uma paisagem, dois temas, topo/meio/rodapé, foco/teclado, marca, página sem cabeçalho e redimensionamento. A faixa não pode intersectar main/rodapé nem criar overflow. O desktop continua com acesso flutuante. `parity-journey.mjs` confere o mesmo comportamento no iframe e no detalhe da vaga.

Para login e Perfil com teclado, execute `dialog-keyboard.mjs` com `parity-server.mjs` (5190). São 20 combinações de viewport/tema/perfil, duas prévias em iframe, três tipos de diálogo com rodapé e fallback sem VisualViewport. O teste simula resize e deslocamentos do viewport visual sem encolher o layout, verifica campos/ações em foco dentro da área visível, login/cadastro/recuperação, edição de perfil/senha e rascunhos protegidos. As imagens recortam apenas a área visível simulada. A simulação não abre um teclado nativo de iOS/Android.

`dialog-keyboard-parent.mjs` acrescenta oito cenários em que apenas a janela externa tem o teclado simulado. Confere a prévia em escala, retrato/paisagem, scroll e redimensionamento do editor, preservando o texto digitado; o iframe mantém seu viewport de layout real.

Para a candidatura completa, rode `application-keyboard.mjs` com candidate-server.mjs: 12 cenários com PDF, consentimento, falhas, reenvio, confirmação e aba Candidaturas. `application-preview.mjs` com parity-server.mjs valida oito prévias responsivas sem envio de dados. Ambos simulam teclado; confira docs/APPLICATION-DIALOG.md.
