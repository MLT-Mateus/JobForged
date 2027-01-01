# Prévia, publicação e acesso pelo portal

O editor renderiza `PortalPresentation`, `VacancyPresentation`, `PublicJobs` e os mesmos componentes de navegação, banners e conta usados nas páginas públicas. O iframe mantém o viewport real selecionado; escala visual não altera os breakpoints. Tema inicial segue a configuração da empresa. Cores, fontes, superfícies e controles continuam nos tokens do Design System e de `brandingStyle`.

O conteúdo em edição altera apenas a prévia. As vagas são consultadas pelo mesmo endpoint público do portal; uma empresa sem vagas mantém o estado vazio e o detalhe pode usar um exemplo explicitamente indicado. Login, envio de candidatura e compartilhamento na prévia são demonstrativos. Filtros não alteram a URL nem as preferências do editor. Links externos não deixam o iframe; links de seção usam a rolagem e o foco do portal.

`DocumentScope` permite aos widgets consultar o documento do iframe. O carrossel respeita carregamento, visibilidade, foco, pausa e movimento reduzido nesse documento; diálogos também usam o viewport e o workspace corretos.

## Sincronia da publicação

`GET /api/portals/:slug` consulta exclusivamente a projeção pública existente, com chave anônima, sem cache ou credenciais privadas. A revisão é a versão publicada. Com `?revision=N`, uma versão igual retorna apenas `unchanged`. Em domínio próprio, o proxy permite somente o slug da empresa verificada.

Portal e detalhe da vaga mantêm sua identidade atualizada ao recuperar foco/visibilidade e a cada 60 segundos enquanto visíveis. Uma publicação confirmada pelo editor anuncia apenas slug e instante no mesmo navegador/origem, antecipando a consulta nas outras abas. Domínios diferentes consultam a mesma revisão pública ao recuperar foco ou pelo intervalo. Não há transporte de rascunhos, cookies ou dados de conta entre origens.

Uma resposta antiga, falha temporária ou consulta que ultrapasse dez segundos preserva a última configuração recebida. A atualização mantém a identidade dos componentes: formulários, sessão e diálogos em andamento não são remontados. A configuração só muda após publicação confirmada. Não existe ação de desativação de domínio neste mecanismo.

## Conta e rotas por perfil

O login mantém a identidade da empresa, explica o cadastro para candidaturas e oferece entrada no painel empresarial. O cabeçalho de visitantes contém marca, links configurados e tema autorizado pela empresa. **Entrar** ocupa uma faixa própria abaixo do cabeçalho em celular (até 680 px) ou janela baixa (até 500 px de altura). Ela faz parte do fluxo, sem posição fixa, sem reservar um espaço fictício apenas no fim da página e sem sobrepor conteúdo/rodapé durante a rolagem. Em desktop com altura suficiente, o acesso fica flutuante no canto inferior direito. Após entrar, um único botão **Perfil** reúne perfil/currículo, notificações, candidaturas e Preferências de tema. O atalho **Área do candidato**, **Painel da empresa** ou **BackOffice** fica exclusivamente dentro do painel lateral, conforme o acesso retornado pelo servidor. Não há cópia de conta no menu compacto nem ao lado de Candidatar-me.

`PortalAccountSlot` e `PortalGuestChrome` são compartilhados entre portal e detalhe de vaga, incluindo as prévias. O acesso usa uma única instância: `PortalAccessLayout`/`PortalAccessRegion` recebem o controle móvel no fluxo, enquanto o desktop o recebe no body. A consulta de largura/altura pertence ao documento do componente, inclusive dentro do iframe; recebe os mesmos tokens da empresa e respeita as áreas seguras do dispositivo. `ThemeSelector` oferece a variante expanded para manter Claro/Escuro legíveis no painel lateral, inclusive no celular. Uma empresa com alternância bloqueada não oferece Preferências de tema. Regras do cabeçalho são limitadas à navegação pública e não escondem as abas do painel.

O servidor produz os destinos com `APP_PUBLIC_URL`, sem confiar no Host do domínio próprio ou em parâmetros de retorno. Os painéis continuam protegidos pelos controles existentes de sessão, perfil e MFA. A integração de sessão entre origens segue o protocolo SSO existente, com verificação de perfil e retorno seguro; cookies permanecem na sua origem. Nenhum token é incluído em URLs. Um login empresarial durante a tentativa de candidatura mantém o atalho ao painel e não dispara o fluxo de candidato.

Estados de visitante, candidato, equipe e plataforma estão disponíveis na página Widgets do Design System. A validação isolada está em `tests/visual-portal/parity-*`; a jornada de cadastro, confirmação, currículo e candidatura continua em `candidate-journey.mjs`. As fixtures usam somente dados sintéticos e não escrevem nos ambientes.

Esta alteração não exige mudança de schema. A publicação usa exclusivamente o fluxo de `develop` para Test.

Validação do cabeçalho e painel: `tests/visual-portal/profile-chrome.mjs` cobre quatro larguras (320–1280 px), dois temas, visitante, candidato, equipe e plataforma; também verifica tema bloqueado. A matriz de paridade confirma a mesma apresentação dentro do iframe e no documento público.

## Diálogos e teclado móvel

`WidgetDialog` usa `useDialogViewport` para acompanhar altura, largura e deslocamentos de VisualViewport no documento do componente. Em prévias de mesma origem, também considera a parte do iframe visível na janela externa, a escala aplicada e os contêineres de rolagem; eventos do teclado/rolagem externos atualizam a posição sem alterar os breakpoints da prévia. Modal, painel lateral e sheet cabem na área visível; resize, scroll do viewport e mudança de foco atualizam a geometria. O campo ou botão em foco é revelado pela rolagem interna do diálogo, preservando o rascunho e a posição da página. O cabeçalho fica compacto em altura reduzida; o rodapé permanece rolável quando necessário. Campos textuais móveis usam fonte mínima de 16 px, sem bloquear o zoom do usuário, e ações têm alvo mínimo de 44 px. A mesma implementação atende login, cadastro, recuperação e Perfil, inclusive as prévias em iframe.

A validação automatizada simula teclados que reduzem só o viewport visual, incluindo offset vertical e horizontal, além de redimensionamento real da janela, rotação e foco por teclado. Essa simulação não equivale a abrir um teclado físico de iOS/Android em um dispositivo real. Referência da geometria: https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport.
