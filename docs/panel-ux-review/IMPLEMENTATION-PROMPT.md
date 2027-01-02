# JobForged | Revisão integral de UI e UX dos painéis

**Prompt de implementação · Versão 2 · Painel da Empresa e BackOffice**

Atue como designer de produto e engenheiro de frontend sênior com experiência em sistemas de design, acessibilidade e produtos SaaS de recrutamento. **Revise, aprimore, implemente e valide cada tela do Painel da Empresa e do BackOffice da JobForged.** Execute a tarefa até a verificação das mudanças em todas as instâncias afetadas. O diagnóstico orienta a implementação. Continue além dele.

O resultado deve permitir que uma pessoa entenda onde está, o que exige atenção, qual ação pode tomar e o que aconteceu depois. Um recrutador deve conseguir retomar a triagem sem refazer a busca. Um operador do BackOffice deve reconhecer a empresa, a pessoa e o alcance de uma ação antes de confirmar. Use essas tarefas para julgar a qualidade visual.

**A identidade aprovada da JobForged é a referência de produto.** Preserve sua linguagem e a estrutura aprovada das páginas. Melhore hierarquia, legibilidade, acabamento, densidade e facilidade de uso. Examine inclusive o que já usa componentes oficiais. Mantenha o que funciona bem e registre a evidência. Corrija todas as divergências encontradas.

**Prioridade desta revisão.** Use o sino de notificações e o painel lateral direito como primeiro caso completo de melhoria. Uma pessoa deve conseguir perceber se há novidades, distinguir os assuntos e localizar o próximo passo sem ler cada mensagem por inteiro. Aplique a mesma disciplina de composição aos demais grupos de informação e controles dos dois painéis.

Desenvolva cada solução para que outra tela possa adotá-la com os mesmos componentes, estados e regras de tema. A paleta escolhida pela empresa deve funcionar tanto no conteúdo da página quanto nas camadas abertas sobre ela. O primeiro caso serve para consolidar o padrão e orientar a revisão de todas as outras telas.

## 1. Comece pela versão real do projeto

1. Leia o `AGENTS.md` aplicável, identifique a revisão de partida e confira o estado do repositório. Preserve o trabalho existente. Trabalhe no fluxo de desenvolvimento do projeto.
2. Abra `/design-system` e percorra as seções relevantes nos temas claro e escuro. Compare os exemplos interativos com `app/design-system/`, `app/components/ui/README.md`, `index.ts` e `ui.css` da biblioteca. Verifique os tokens `--jf-ui-*` e as regras globais e de módulo que afetam a renderização.
3. Consulte `docs/INPUT-CONTENT-RULES.md`, `app/components/ui/field-copy.ts` e `docs/PANEL-LAYOUT-2026-11-14.md`. Aproveite `docs/UX-AUDIT-IMPLEMENTATION.md`, `docs/UX-AUDIT-REVALIDATION-2026-11-22.md` e `docs/ux-audit-progress.json` como histórico. Reavalie os itens pertinentes na versão atual. Preserve a arquitetura aprovada da Home e de Personalização e revise todos os seus elementos internos.
4. Cruze rotas, menus, permissões, parâmetros, renderização condicional, componentes e telas abertas no navegador. Confira `app/app/`, `app/home/`, `app/backoffice/`, `app/components/admin/backoffice-model.ts` e as pastas dos módulos. Se estiver disponível, use `mapa-ui-paineis-jobforged.md` como índice inicial. O trabalho deve funcionar também sem esse arquivo.
5. Capture o estado anterior com dados sintéticos representativos. Registre a tarefa principal, o problema observado, a consequência para o usuário e a mudança proposta. Se a tarefa já for clara e consistente, identifique o padrão que merece ser preservado.

O escopo cobre a experiência administrativa completa, incluindo telas internas sem item de menu. Valide as prévias abertas pelo painel e o impacto de componentes compartilhados no restante da aplicação. Reserve mudanças em páginas públicas, área do candidato, autenticação geral e sala imersiva para correções diretamente necessárias à integração ou para evitar regressões.

## 2. Mapa mínimo de telas e tarefas

A referência inicial na revisão `5a5406c` contém 17 páginas empresariais e 10 destinos de BackOffice. Refaça a descoberta no código atual. Inclua tudo o que surgir além desta lista. Cada linha indica uma tarefa de verificação e exige inspeção dos demais elementos da tela.

### Painel da Empresa

| ID | Rota | O que a pessoa precisa conseguir fazer |
|---|---|---|
| E01 | `/app/home` | Distinguir pendências, próximos passos, indicadores e comunicados. Verificar a primeira experiência e uma empresa com atividade intensa. |
| E02 | `/app/dashboards` | Entender período, unidade, volume e distribuição por etapa. Comparar dados sem confundir zero, ausência e consulta em andamento. |
| E03 | `/app/vagas` | Encontrar uma vaga por busca e filtros, reconhecer situação e pendências, alternar visualização, abrir e voltar ao mesmo contexto. |
| E04 | `/app/vagas/nova` | Percorrer as etapas, usar a assistência disponível, localizar campos pendentes, salvar rascunho e entender o que falta para publicar. |
| E05 | `/app/vagas/[jobId]` | Identificar a vaga e seu estado, consultar detalhes, candidaturas, automações e configurações. Distinguir revisão pendente de versão publicada. |
| E06 | `/app/vagas/[jobId]/editar` | Corrigir uma pendência na seção certa, revisar o conteúdo existente e sair sem perder alterações por engano. |
| E07 | `/app/vagas/[jobId]/preview` | Reconhecer a prévia, verificar conteúdo longo e voltar à edição ou à coleção sem confundir prévia e publicação. |
| E08 | `/app/filiais` | Consultar unidades, editar identificação e endereço, revisar fotos e vínculos e entender falhas parciais de envio. |
| E09 | `/app/candidaturas` | Fazer triagem nas visualizações disponíveis, abrir perfil, currículo, atividades e histórico, mover uma candidatura e identificar o resultado. |
| E10 | `/app/agenda` | Consultar lista e calendário, selecionar data, entender fuso, responsáveis e vínculos, criar ou editar compromisso e voltar ao período. |
| E11 | `/app/videochamadas` | Distinguir reuniões em andamento, agendadas, preparadas e históricas. Reconhecer ações de criar, copiar convite, entrar, cancelar e encerrar conforme o estado. |
| E12 | `/app/personalizacao` | Navegar por seções, textos, elementos, marca, cores, fontes, domínio e histórico. Distinguir rascunho, arquivo enviado, alteração salva e publicação. |
| E13 | `/app/personalizacao/previa` | Conferir a apresentação em diferentes tamanhos, identificar a natureza privada da prévia e retornar ao editor. |
| E14 | `/app/administradores` | Encontrar uma pessoa, entender função e permissões, reconhecer convites e revisar alterações de acesso antes de confirmá-las. |
| E15 | `/app/financeiro` | Identificar plano e situação, distinguir cobranças indisponíveis de falhas de consulta e evitar sugerir transações inexistentes. |
| E16 | `/app/configuracoes` | Localizar dados da empresa, preferências e histórico. Entender o alcance de cada mudança e reconhecer alterações pendentes. |
| E17 | `/app/minha-conta` | Distinguir dados pessoais, vínculo e segurança. Entender quais alterações são imediatas e quais exigem confirmação. |

### BackOffice

| ID | Rota | O que a pessoa precisa conseguir fazer |
|---|---|---|
| B01 | `/backoffice` | Identificar pendências operacionais, prioridade, atividade recente e indicadores parciais ou indisponíveis. |
| B02 | `/backoffice/empresas` | Localizar e comparar empresas, distinguir plano e situação operacional, inspecionar um registro e retornar à lista filtrada. |
| B03 | `/backoffice/empresas/[id]` | Percorrer Dados, Equipe, Convites e Gestão. Identificar a empresa em cada ação e revisar impacto, motivo e confirmação de operações sensíveis. |
| B04 | `/backoffice/usuarios` | Diferenciar pessoa, conta global, empresa e vínculo. Conferir qual vínculo uma edição afeta. |
| B05 | `/backoffice/convites` | Conferir empresa, destinatário, validade e situação. Distinguir ações aplicáveis a convites pendentes, aceitos, expirados e revogados. |
| B06 | `/backoffice/comunicacao-interna` | Revisar banners e comunicados, ordem, vigência, audiência, anexos, prévia, rascunhos e confirmação de publicação. |
| B07 | `/backoffice/configuracoes` | Entender quais dados se aplicam à plataforma inteira, revisar alterações e recuperar o formulário após erro. |
| B08 | `/backoffice/auditoria` | Combinar filtros e ler quem fez o quê, quando e em qual empresa. Consultar detalhes técnicos sob demanda. |
| B09 | `/backoffice/seguranca` | Reconhecer a situação da verificação adicional, expiração, erro e retomada segura. Revisar também a verificação prévia às demais seções. |
| B10 | `/backoffice/integracoes` | Identificar integração, configuração e situação. Localizar erros na linha ou no campo de origem, preservando os dados editados. |

### Entradas alternativas e elementos persistentes

- Verifique `/home`, `/dashboards`, `/vagas`, `/agenda`, `/candidaturas`, `/administradores`, `/financeiro`, `/configuracoes`, `/minha-conta` e `/personalizacao`. Classifique cada entrada como redirecionamento, implementação compartilhada, tela independente ou rota indisponível, com evidência. Em especial, compare `/vagas` e `/app/vagas`. Confirme a navegação efetiva antes de concluir que são equivalentes.
- Audite menu aberto e recolhido, navegação móvel, cabeçalhos, identificação de organização e usuário, tema, avatar, notificações, retorno, saída, carregamento de sessão, ausência de acesso, erros de rota, expiração de sessão e confirmação de descarte.
- Abra todas as abas, menus por linha, filtros avançados, seletores, calendários, painéis laterais, modais, confirmações sobrepostas, assistentes e prévias. Inclua as variantes acessíveis por link direto, seleção, teclado, perfil ou estado dos dados.

## 3. Decida o desenho de cada página pela tarefa

Para cada tela, responda internamente a três perguntas. Qual decisão a pessoa precisa tomar? O que ela precisa ver ao mesmo tempo para decidir? O que pode aparecer depois, sem dificultar a tarefa? Use as respostas para escolher a composição e retirar ruído.

| Tarefa | Composição preferencial | Critério de qualidade |
|---|---|---|
| Acompanhar a operação | Resumo, exceções relevantes e acesso ao detalhe | A pessoa distingue o que precisa de intervenção e o que é apenas informativo. |
| Encontrar e comparar | Cabeçalho com ação principal, filtros, resumo, visualização e resultados | Colunas e valores comparáveis ficam alinhados. A busca e o total deixam claro o recorte em uso. |
| Fazer triagem | Lista ou quadro por etapa, com detalhe contextual | A pessoa reconhece vaga, candidato e etapa mesmo depois de abrir um painel ou mover um item. |
| Inspecionar um registro | Identidade, situação, ações frequentes e seções de detalhe | A ação sempre deixa claro qual entidade será afetada. |
| Criar ou editar | Grupos por assunto na ordem de preenchimento, ajuda local e ações previsíveis | Erros levam ao campo correto. Campos avançados ficam acessíveis sem disputar atenção com os essenciais. |
| Configurar com prévia | Editor e prévia coordenados, alternância clara em tela estreita | A pessoa entende qual versão está vendo, qual mudança está pendente e como voltar. |
| Consultar histórico | Linha do tempo ou tabela cronológica com detalhe expansível | Autor, ação, alvo, data e resultado podem ser lidos sem abrir todos os registros. |

Em cada família, compare a solução atual com referências pertinentes. Adapte os padrões escolhidos usando os componentes da JobForged. Registre o problema resolvido e a razão da escolha. Uma tendência visual, sozinha, não justifica uma alteração.

- Compare filtros e contagem de candidatos com a [triagem do Greenhouse](https://support.greenhouse.io/hc/en-us/articles/27104809835291-Talent-Filtering). Compare a separação entre filtrar registros e mudar a apresentação com as [opções de visualização do Linear](https://linear.app/docs/display-options).
- Avalie alinhamento de linhas, comandos globais e ações por registro nas [tabelas do Carbon](https://carbondesignsystem.com/components/data-table/usage/). Para indicadores, consulte os [painéis do Carbon](https://carbondesignsystem.com/data-visualization/dashboards/) e escolha gráficos pela pergunta que respondem.
- Para formulários extensos, avalie o [resumo de erros do GOV.UK](https://design-system.service.gov.uk/components/error-summary/). Para ilustrações, avalie escala, contexto e ênfase nas [orientações da Atlassian](https://atlassian.design/foundations/illustrations/).

Reutilize primeiro os ícones, ilustrações, logos, avatares padrão, indicadores de carregamento e demais recursos aprovados. Se houver uma lacuna, crie ou incorpore um recurso compatível, com origem e direito de uso registrados, nas dimensões e nos temas corretos. Publique-o na biblioteca e no DS. Evite importar kits visuais inteiros ou reproduzir a marca de outro produto.

### 3.1. Direção visual moderna e replicável

Organize o trabalho em quatro níveis. Cada nível deve resolver uma decisão uma única vez e permitir sua reutilização.

| Nível | Decisões compartilhadas | Aplicação na JobForged |
|---|---|---|
| Fundamentos | Tipografia, espaços, raios, espessuras, proporções, elevação e movimento | Use as escalas aprovadas para construir o ritmo da tela. |
| Componentes | Anatomia, tamanho, variantes, estados e acessibilidade | Botão de ícone, contador, indicador de leitura, avatar, ação, campo e divisor. |
| Composições | Posições relativas, alinhamentos e comportamento em diferentes larguras | Cabeçalho com ações, lista de eventos, grupo de atributos, filtros e painel lateral. |
| Páginas | Objetivo, dados, permissões e ordem dos grupos | Cada módulo monta as peças adequadas à tarefa e fornece conteúdo e ações. |

- **Hierarquia.** Em cada grupo, escolha um elemento principal, um contexto de apoio e uma ação reconhecível. Use escala tipográfica, peso, posição e proximidade para orientar o olhar. Reserve o contraste mais forte para a informação que orienta a decisão.
- **Formas e superfícies.** Use o raio de controle para campos e botões, o de superfície para grupos e o formato circular para sinais compactos adequados. Diferencie de forma previsível um botão acionável, um estado informativo e um contador. Preserve o alinhamento óptico entre ícone, texto e área de clique.
- **Profundidade.** Dê preferência a espaço, contraste de superfície e divisórias sutis para organizar conteúdo no mesmo plano. Reserve elevação e sombra para camadas flutuantes. Evite empilhar molduras, fundos coloridos, sombras e selos para destacar o mesmo dado.
- **Densidade.** Compare uma tela com poucos dados e outra com muitos. Mantenha uma área útil generosa para leitura e comparação. Elimine espaçamentos duplicados gerados pela soma do contêiner, do grupo e de cada item. Oculte espaços de elementos opcionais ausentes.
- **Movimento.** Use transições breves para indicar abertura, seleção e mudança de estado. Ao atualizar uma contagem ou marcar um item como lido, preserve a posição da lista e dos controles vizinhos sempre que possível.

**Regra de desenvolvimento.** Antes de criar uma peça, localize o equivalente no DS e nos módulos. Reutilize o componente diretamente, amplie uma variante compatível ou extraia uma composição comum dos usos reais. Crie uma abstração nova apenas se houver uma responsabilidade clara. Evite cópias por módulo, condicionais por nome de cliente, estilos duplicados e componentes genéricos com dezenas de opções incompatíveis.

Separe obtenção de dados e permissões da apresentação. Um componente de lista recebe os itens, estados e ações permitidas. A tela controla a consulta e a navegação. Documente no DS a anatomia, variantes, limites de conteúdo, estados, comportamento responsivo e exemplos reais de uso. Demonstre que o padrão funciona num segundo contexto sem copiar o CSS do primeiro.

### 3.2. Personalização que acompanha todos os componentes

Rastreie o caminho da configuração publicada até os estilos efetivamente calculados. Confira `CompanyBrandingProvider`, `brandingStyle`, `paletteFor`, `color-contrast.ts`, `useThemePreference`, `WorkspaceShell` e as regras de `company-branding.css`. Reutilize a resolução de tema existente e corrija divergências na origem.

| Camada | Deve acompanhar a configuração | Deve permanecer consistente |
|---|---|---|
| Identidade da organização | Marca, logo, tipografia, densidade e paleta nas opções suportadas | Ordem de leitura, proporções e significado das ações. |
| Navegação e ações | Fundo, texto, ação principal, hover, seleção e foco | Diferença perceptível entre atual, disponível, pressionado e desabilitado. |
| Informação e camadas | Superfícies, divisores, ícones, indicadores, contadores, menus, dicas, alertas e painéis | Legibilidade e separação entre primeiro plano e fundo. |
| Situações operacionais | Tons acessíveis de sucesso, atenção, erro e informação sobre a paleta ativa | Significado do estado, apoiado por forma, ícone ou texto. Uma novidade comum não representa perigo. |

1. Consuma tokens por função, como superfície elevada, texto secundário, destaque de leitura, foco e texto sobre destaque. Reutilize os papéis existentes. Inclua no DS os que faltarem e defina seus valores para cada tema. Evite cores fixas em páginas, SVGs, gráficos, fundos e pseudo-elementos. Use `currentColor` em ícones monocromáticos quando apropriado.
2. Resolva o contraste do par completo, inclusive no hover, foco, seleção e desabilitado. Se a cor empresarial for clara ou escura demais, derive uma combinação legível pelo mecanismo central ou use a alternativa aprovada. Preserve a escolha original armazenada.
3. Respeite a preferência publicada, o modo de sistema, a escolha do usuário e a permissão de alternância da empresa. Valide mudança de tema com um painel aberto, troca de organização e recarregamento. O conteúdo deve manter foco, rolagem, filtro e rascunho ao alternar a aparência. Ao trocar de organização, isole dados e preferências conforme o escopo de cada um.
4. Verifique a herança dos tokens em diálogos, sobreposições, elementos renderizados fora da árvore visual da página e prévias. O BackOffice conserva a identidade da plataforma ao inspecionar uma empresa. Uma prévia empresarial recebe o tema no seu próprio contêiner.
5. Monte uma demonstração interativa no DS com os mesmos componentes da aplicação. Alterne a marca padrão, uma paleta muito clara, uma muito escura e uma saturada, nos modos suportados. Compare, lado a lado ou por alternância, o mesmo conteúdo e os mesmos estados sem duplicar a implementação.

## 4. Revise do conjunto ao elemento

**Página e seção.** Verifique grade, largura útil, alinhamento das bordas, sequência de leitura, tamanho dos títulos, comprimento das linhas, espaço entre grupos e densidade. Aproxime o rótulo de seu campo e separe grupos de tarefas diferentes. Remova títulos repetidos, molduras sem função, cartões dentro de cartões e áreas vazias que afastam ações do conteúdo. Use a escala do DS. Preserve densidade útil em tarefas repetitivas.

**Ações e ícones.** Dê destaque à ação principal de cada contexto. Mantenha visíveis as ações frequentes e agrupe as ocasionais. Nomeie ações com verbo e objeto quando houver ambiguidade. Separe ações destrutivas das rotineiras e preserve confirmações proporcionais ao impacto. Confira altura, preenchimento, raio, alinhamento óptico, traço, espaçamento e área acionável. Botões só com ícone precisam de nome acessível e explicação disponível também por foco. Não esconda uma ação essencial atrás de hover.

**Campos, um por um.** Confira necessidade, sequência, rótulo persistente, ajuda, exemplo, unidade, máscara, formato local, tipo de teclado, obrigatoriedade, valor inicial, seleção, limpeza, validação, limite, leitura e edição. Dimensione pela natureza do dado. Aplique a regra compartilhada para campos vazios com verbo, dado e três pontos literais, como `Busque por nome...`. Use de duas a quatro palavras e prefira até 28 caracteres antes do sufixo. Preserve valores reais, inclusive zero. Diferencie `Não informado`, `Carregando...` e `Indisponível`. Valide também uploads, datas, seletores múltiplos, caixas de seleção, controles de alternância e texto rico.

**Listagens e gráficos.** Compare visualizações com exatamente os mesmos dados. Revise cabeçalhos, linhas, blocos, ordenação, paginação, totais, filtros ativos e limpeza. Preserve a preferência de visualização e o retorno à busca, à página e à posição quando aplicável. Diferencie uma coleção vazia de uma busca sem resultados. Ofereça a próxima ação apropriada a cada caso. Para gráficos, identifique unidade, período e legenda, preserve escalas honestas e ofereça acesso textual aos valores. Não crie métricas ou séries fictícias.

**Estados e camadas.** Exercite repouso, hover, foco visível, pressionado, selecionado, desabilitado, somente leitura, carregamento, envio, sucesso, alerta, erro, falha parcial e recuperação, conforme aplicável. Verifique imagens ausentes, listas extensas, textos longos e conteúdo variável. Menus e dicas devem caber na área visível. Confira a ordem das camadas, fechamento por teclado, retorno de foco e rolagem após fechar a última janela. Microinterações devem esclarecer a mudança e respeitar a preferência por movimento reduzido.

**Comunicação.** Escreva em português do Brasil com os termos do produto. Diga o que ocorreu e como prosseguir. Vincule o erro ao campo, use `InlineNotice` para orientação persistente, `WorkspaceState` para falha do módulo com recuperação e o host global de `AppToast` para o resultado de uma ação. Evite repetir mensagens e sons. Preserve rascunhos, valores enviados com erro, prevenção de duplo envio e avisos de alterações não salvas.

### 4.1. Painéis laterais, grupos flutuantes e hierarquia interna

Revise `WidgetDialog`, sua variante `drawer`, `FocusPopover`, seletores flutuantes e os estilos de `widgets.css`. Percorra notificações, detalhes de candidatura, gestão de membros, assistência de vagas e demais usos descobertos. Compare as aparições independentes e as abertas dentro de outro fluxo.

**Escolha a superfície pela tarefa.** Use um menu ancorado para poucas ações locais, uma janela flutuante para uma escolha breve, um painel lateral para leitura ou edição contextual e um diálogo de confirmação para uma decisão pontual. Em espaço reduzido, adapte a apresentação ao tamanho útil sem duplicar o fluxo nem perder dados.

| Região | Estrutura visual | Comportamento esperado |
|---|---|---|
| Cabeçalho | Título curto, contexto indispensável e fechar em posição previsível | A pessoa reconhece o assunto e sabe como voltar. Remova subtítulos que apenas repetem o título. |
| Controles | Filtro, abas ou ações de escopo geral agrupados e alinhados ao conteúdo | Seleção e alcance ficam claros mesmo com rolagem. Remova a faixa quando ela não tiver função. |
| Corpo | Um eixo de leitura, grupos por assunto e metadados próximos do dado a que pertencem | Uma região principal de rolagem. Abrir detalhes mantém o item de referência à vista. |
| Rodapé | Somente ações do conjunto ou navegação necessária | Reserve seu espaço no fluxo. Se a ação pertence a um item, mantenha-a nesse item. |

**Ritmo inicial para validar com os tokens existentes.** Use `--jf-ui-space-6` nas margens internas amplas e `--jf-ui-space-4` nas estreitas. Considere `space-1` ou `space-2` entre título e contexto, `space-3` entre ícone e conteúdo, `space-3` ou `space-4` no respiro vertical das linhas e `space-5` ou `space-6` entre grupos. Esses sufixos pertencem à escala `--jf-ui-space-*`. Ajuste por variante compartilhada conforme o conteúdo e a área disponível. Alinhe o início de títulos, filtros, listas e rodapé. Evite somar o preenchimento de dois contêineres aninhados.

**Apresentação dos dados.** Em uma ficha de pessoa, destaque identidade e vínculo, depois organize contato, permissões e histórico em seções. Em uma candidatura, aproxime nome, vaga e etapa. Em uma conversa, mantenha histórico e área de escrita coordenados. Não apresente todos os conteúdos como uma sequência de campos desabilitados ou cartões idênticos.

**Janela reduzida.** Defina larguras reutilizáveis pela tarefa. Preserve a referência à página de origem no desktop e permita ocupar a largura útil no celular. Teste o painel aberto com teclado virtual, título longo e confirmação sobreposta. Ao fechar a última camada, devolva o foco ao controle de origem e preserve a posição da página. Em uma camada modal, mantenha o foco dentro dela. Em um menu ancorado, mantenha a relação com o acionador e reposicione perto das bordas.

### 4.2. Caso prioritário · Sino e central de notificações

**Resultado esperado.** Ao olhar o cabeçalho, a pessoa percebe quantas notificações ainda não leu. Ao abrir a lateral direita, identifica assunto, contexto e recência. A mensagem completa continua acessível para quem precisar dos detalhes. Resolva a dificuldade de leitura rápida com organização visual, sem acrescentar parágrafos explicativos.

#### Primeiro, confira os dois acionadores

Na revisão de partida, `admin/NotificationBell.tsx` atende aos dois painéis e exibe um `StatusBadge` ao lado do sino. `ui/NotificationTrigger.tsx` possui outra apresentação de contagem e também exerce funções de perfil ou entrada no portal. `ui/NotificationPanel.tsx` e `ui/communications.css` participam da apresentação da lista. Confirme as importações atuais antes de editar.

- Forme **um único botão de sino com contador integrado**. Centralize o ícone em uma área de toque estável. Posicione o contador no canto superior direito do sino, com espaço para crescer sem cobrir a forma do sino, cortar na borda ou deslocar o seletor de tema.
- Use uma forma circular para um dígito e uma cápsula curta para dois dígitos ou `99+`. Centralize os algarismos, mantenha altura estável e separe o contador do fundo com um contorno da superfície ativa. O número integra o botão e não recebe foco próprio.
- Oculte a contagem quando o total confirmado for zero. Mostre de 1 a 99 e abrevie acima disso. Preserve o total real no nome acessível, com singular e plural corretos. Não converta erro ou consulta pendente em um falso zero. Indique visualmente quando o painel estiver aberto.
- Reutilize a parte comum do contador em outros acionadores compatíveis. Preserve a identidade e o comportamento de acesso ou perfil do portal. Evite alterações gerais em `StatusBadge` que afetem selos de situação em outras telas.

#### Depois, redesenhe a lista para leitura rápida

Adote uma **lista contínua com linhas alinhadas** como composição inicial. Compare-a com a versão anterior usando o mesmo volume de avisos. Reduza bordas, etiquetas e botões repetidos. Mantenha o título do painel, a ação de fechar e o filtro de não lidas. Exiba o total uma única vez dentro do painel se ele ajudar a entender o filtro.

| Posição | Conteúdo | Diretriz |
|---|---|---|
| Início da linha | Ícone de assunto ou avatar pertinente | Reserve uma coluna estável. Use um único símbolo principal em cada linha. |
| Centro, primeira linha | Evento em destaque | Mostre primeiro o que aconteceu. Dê maior peso aos itens não lidos. |
| Centro, linha de apoio | Vaga, etapa, compromisso ou trecho relevante | Mostre apenas o contexto que diferencia esse aviso dos vizinhos. Não repita o título. |
| Extremidade | Tempo e estado de leitura | Alinhe o horário. Combine um pequeno marcador de não lido com diferença de peso e estado acessível. |
| Ação | Destino ou expansão da mensagem | Destaque a ação útil. Preserve a ação separada de marcar como lida, acessível por toque e teclado. |

Abaixo estão exemplos de composição com dados fictícios. Os nomes dos ícones descrevem a intenção visual. Escolha equivalentes do DS. Mostre cada sinal apenas quando houver dados para sustentá-lo.

| Sinal visual | Título | Contexto visível | Tempo | Ação disponível |
|---|---|---|---|---|
| Pessoa com sinal de adição | **Nova candidatura** | Designer de Produto | Há 8 min | Ver candidatura |
| Etapas conectadas | **Candidatura atualizada** | Entrevista técnica | Há 35 min | Ver candidatura |
| Calendário | **Lembrete de compromisso** | Entrevista com a equipe | Há 1 h | Ver agenda |
| Megafone | Comunicado interno | Manutenção programada | Ontem | Ler mensagem |

Use uma apresentação compacta de tempo com data e hora completas acessíveis. Diferencie o horário de envio do horário do compromisso. Permita abrir mensagens extensas sem perder o contexto. Em largura estreita, reposicione o tempo e as ações antes de comprimir a coluna principal. Evite botões aninhados, áreas de clique sobrepostas e ações exclusivas de hover.

#### Use apenas informações disponíveis

O contrato `InboxItem` observado em `app/lib/communication-types.ts` contém `id`, `title`, `message`, `link`, `dispatched_at` e `read_at`. Os alertas de empresa e os comunicados chegam à mesma lista. Confira o contrato vigente de `/api/communications`.

- Prefira metadados explícitos de evento quando existirem. Se só houver um destino interno conhecido, use-o para identificar o módulo e nomear a ação. Um link para Candidaturas, sozinho, não distingue uma nova candidatura de uma mudança de etapa. Para eventos sem classificação confiável, use um ícone neutro, o título original e o contexto disponível.
- Não deduza prioridade, pessoa, empresa, prazo ou tipo de evento por palavras soltas. Não carregue um perfil por item para ilustrar a lista. Preserve a mensagem integral, a segurança dos links e o acesso autorizado. Se o item não tiver destino, ofereça leitura ou expansão conforme o conteúdo.
- Mantenha o total de não lidas independente da página atual. Preserve a ordenação, o filtro, a paginação e a marcação explícita de leitura. Abrir a lateral não marca tudo como lido. Ao marcar o último item de uma página filtrada, retorne à página válida ou apresente o vazio correto. Em caso de falha, mantenha ou restaure o estado anterior e ofereça nova tentativa.
- Distinga uma caixa vazia de uma caixa sem pendências. Durante a atualização em segundo plano, não roube o foco, não reordene bruscamente o conteúdo em leitura e não anuncie repetidamente a mesma contagem.

## 5. Faça as mudanças chegarem a todas as instâncias

1. Mantenha uma matriz versionada de telas e um vínculo entre cada ocorrência visual e a definição que a controla. Use um identificador estável por rota, contexto, grupo, elemento e variante. Linha de código serve como localização auxiliar. Registre também os itens mantidos.
2. Combine inspeção visual com busca no código. Inclua importações diretas, reexportações, componentes intermediários, controles HTML, tabelas geradas por configuração, ramificações por permissão, ícones passados por propriedade, CSS local, estilos em linha, pseudoelementos e regras responsivas. Use `scripts/audit-inputs.mjs` e `docs/input-inventory.json` como apoio aos campos, conferindo a diferença gerada no inventário.
3. Identifique a origem de cada problema. Corrija tokens e componentes reutilizáveis na biblioteca. Corrija composição e ordem específicas no módulo. Quando faltar uma variante legítima, implemente-a na biblioteca e mostre a mesma implementação no catálogo do DS, inclusive em estados de erro e no tema escuro.
4. Confira especialmente `WorkspaceShell`, `AdminShell`, `BackofficeShell`, `WorkspacePageHeader`, `Panel`, `PanelHeading`, `ActionButton`, `FormActions`, os controles de `FormControls.tsx`, `CollectionView`, `WorkspaceTabs`, `WidgetDialog`, `FocusPopover`, `NotificationBell`, `NotificationTrigger`, `NotificationPanel`, `MetricCard`, `StatusBadge` e `DisplayValue`. Confirme os nomes e contratos vigentes. Substitua cópias e remova sobrescritas concorrentes quando houver equivalente compartilhado.
5. Para cada mudança compartilhada, gere a lista completa de consumidores diretos e indiretos. Inspecione cada contexto após a mudança, inclusive os módulos já revisados. Procure consumidores antigos remanescentes. Uma alteração posterior em um componente reabre a validação de todas as instâncias afetadas.
6. Na matriz, separe repetição de dados de variação de interface. Linhas idênticas de uma tabela podem compartilhar a definição, com testes de primeira, intermediária e última posição. Registre separadamente ações, estilos, conteúdos extremos, permissões, modos e estados que mudam a apresentação. Uma captura pode comprovar vários elementos identificados na mesma tela. Nenhum elemento pode ficar sem vínculo com uma evidência.

**Exemplo de aplicação.** Ao alterar `TextField`, confira a busca geral de candidaturas, a busca dentro da vaga, a busca do BackOffice e todos os demais consumidores descobertos. Verifique alinhamento ao lado de filtros, foco único no contêiner, ajuda ou erro em duas linhas, ícone e limpeza sem sobreposição. Valide também o diálogo estreito e o teclado móvel quando presentes. A demonstração no DS cobre apenas o componente isolado.

## 6. Valide a experiência em uso

- **Responsividade.** Verifique cada tela e composição distinta em 320, 390, 768 e 1280 px, nos temas claro e escuro. Acrescente desktop amplo e paisagem com altura reduzida, sobretudo em menus, editores e janelas com ações fixas. Teste textos compridos, teclado virtual, zoom, áreas seguras, rolagem até o último item e mudança de orientação. Exija alvos de toque de pelo menos 44 × 44 px conforme o padrão do projeto. Evite rolagem horizontal da página. Quando uma tabela, calendário ou quadro exigir duas dimensões, contenha a rolagem no componente e preserve o acesso às ações.
- **Acessibilidade.** Use as [WCAG 2.2, nível AA](https://www.w3.org/TR/WCAG22/) como critério. Confira [contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) de 4,5:1 para texto comum e 3:1 para texto grande e [contraste não textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) de 3:1 nos elementos aplicáveis. Valide navegação por teclado, foco sem obstrução, semântica, leitura assistiva, anúncios de erro, uso sem depender de cor e alternativa ao arrastar. Confira o [comportamento de diálogos modais](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
- **Contextos.** Compare a marca padrão e as personalizações empresariais suportadas, inclusive cores extremas e logos de proporções diferentes. Confira os papéis efetivos de titular, administrador, membro com restrições e operador da plataforma. Preserve autorização, verificação adicional, isolamento entre empresas, regras de negócio, operações disponíveis e valores enviados.
- **Tarefas completas.** Reproduza a mesma tarefa antes e depois com dados equivalentes. Compare passos desnecessários, perda de contexto, necessidade de redigitar, erros evitáveis e visibilidade do resultado. Registre medidas observadas. Não invente ganhos de tempo ou satisfação.
- **Ambientes.** Reutilize as bancadas de `tests/visual-backoffice/`, `tests/visual-recruitment/`, `tests/visual-job-chat/`, `tests/visual-meetings/` e `tests/visual-portal/` conforme o impacto. A bancada isolada do BackOffice recusa gravações de propósito. Use-a para validar falhas e preservação de dados. Só registre sucesso de gravação com evidência adequada em ambiente autorizado. Use dados de teste e preserve os controles de acesso.

### 6.1. Provas específicas de qualidade visual

| Ensaio | Como verificar | Condição de aceite |
|---|---|---|
| Leitura rápida | Apresente uma lista mista de itens lidos e não lidos, com mensagens recolhidas. Peça para localizar uma candidatura, um compromisso e um aviso ainda não lido. | É possível reconhecer o assunto e o contexto fornecido, diferenciar leitura e identificar a próxima ação sem abrir cada mensagem. Registre ambiguidades e corrija a hierarquia. |
| Contador estável | Compare 0, 1, 9, 10, 99, 100 e 1.250 não lidas, inclusive durante carregamento e erro. | O sino permanece centralizado, a contagem não se solta do botão e os elementos vizinhos mantêm a posição. A tecnologia assistiva recebe o valor integral nos totais conhecidos. |
| Lista em uso | Alterne o filtro, abra uma mensagem longa, percorra várias páginas e marque a última notificação como lida. Simule falha e nova tentativa. | Contagem, conteúdo, foco, página e filtro permanecem coerentes. Valores não confirmados não aparecem como sucesso. |
| Lateral e camadas | Compare notificações, ficha de candidatura, gestão de membro e assistente de vaga. Abra um menu junto à borda e uma confirmação sobre a lateral. | Os alinhamentos se repetem, a leitura permanece confortável, o fechamento é previsível e nenhuma ação fica encoberta. |
| Temas e marcas | Repita o mesmo cenário em duas empresas com paletas contrastantes, nos modos permitidos, e no BackOffice. Verifique também a prévia e o retorno ao padrão. | Contador, textos, ícones, foco, seleção e camadas herdam o tema correto. A identidade de uma empresa não aparece na outra nem no BackOffice. |
| Reutilização | Confronte o catálogo com os arquivos importados nas telas e a renderização de dois consumidores de cada padrão compartilhado, quando houver. | As variações são explicadas pela API e pelos tokens. Cada ocorrência afetada consta na matriz da seção 5. |

Para o ensaio de leitura rápida, compare a versão anterior e a nova com os mesmos dados, largura e tema. Observe quais pistas foram suficientes e onde foi preciso expandir o texto. Separe inspeção técnica e avaliação com usuários. Se não houver participantes disponíveis, faça a inspeção com os detalhes recolhidos e registre a limitação.

Inclua como evidência um comparativo do cabeçalho, um da lateral aberta e um do mesmo componente em marcas diferentes. Use capturas reais do produto, com dados sintéticos, e indique a mudança visual que resolveu cada dificuldade.

## 7. Execução, continuidade e aceite

Trabalhe em lotes rastreáveis. Primeiro inventarie e capture a referência anterior. Depois implemente o caso de notificações nos dois painéis e no DS. Verifique o padrão de painel lateral em uma segunda tarefa, como a ficha de candidatura. Valide também uma tela densa de cada painel. Prossiga por todas as famílias e rotas. Por último, refaça a varredura e compare o conjunto descoberto com o conjunto verificado. Mantenha no escopo todos os itens descobertos.

Mantenha a matriz atualizada a cada lote em um arquivo versionado legível por máquina, com resumo Markdown. Use os campos abaixo ou equivalentes do projeto.

```text
ID | painel | rota e caminho para abrir | perfil | tarefa | seção | elemento e variante
origem no código | referência do DS | problema ou motivo para manter | decisão | consumidores
estado | largura | marca | modo de tema | tokens e composição | camada | ambiente | revisão
método | evidência | resultado | pendência
```

Separe a decisão de design (`manter`, `corrigir`, `consolidar` ou `criar variante`) do resultado da verificação (`pendente`, `aprovado`, `falhou`, `bloqueado` ou `não aplicável`). Justifique cada caso não aplicável. Ao retomar o trabalho, compare a revisão registrada com o código atual, reabra os itens afetados e prossiga do primeiro ponto pendente.

Automatize a comparação das rotas e dos pontos de uso com a matriz quando possível. Sinalize elementos sem classificação, telas sem evidência, definições antigas ainda em uso e resultados que perderam validade. Acrescente testes de regressão para os problemas relevantes e execute as verificações do projeto, inclusive `npm run check` conforme o `package.json` atual. Revise visualmente as diferenças das capturas antes de aceitar novas referências.

Siga o fluxo de branch, PR, CI e publicação em Test definido no repositório. Confira a revisão efetivamente publicada e valide os fluxos autenticados possíveis em Test. Live exige autorização explícita separada. Se faltar acesso a alguma combinação, avance nas demais e registre exatamente o que ficou sem verificação.

### Critérios para encerrar

- [ ] Toda rota, entrada alternativa, aba, etapa, janela, variante de permissão e estado relevante descoberto tem identificação e resultado.
- [ ] Cada grupo e elemento de interface foi confrontado com o DS. Toda divergência foi corrigida ou permanece identificada como pendência.
- [ ] Cada mudança compartilhada foi conferida em todos os contextos consumidores afetados na revisão final. Biblioteca, catálogo, prévias e páginas estão coerentes.
- [ ] A apresentação do sino, do contador e da lista foi aprimorada nos dois painéis. O ensaio de leitura rápida e a verificação dos estados de contagem estão documentados.
- [ ] Painéis laterais e grupos flutuantes seguem padrões compartilhados de alinhamento, espaçamento, foco, rolagem e ações, com conteúdo adaptado à tarefa.
- [ ] A mesma implementação responde às paletas e aos modos suportados, inclusive com camadas abertas. O catálogo demonstra a alternância e os casos de contraste difícil.
- [ ] Os dois painéis foram exercitados com dados, vazios, erros e recuperação. Os fluxos preservam contexto, rascunhos, permissões e integridade das ações.
- [ ] As verificações visuais, responsivas, de acessibilidade e de funcionamento possuem evidências identificáveis, com dados pessoais protegidos.
- [ ] A conciliação final não encontrou rotas esquecidas, instâncias órfãs, falhas abertas, bloqueios ou evidências desatualizadas no escopo declarado completo.

**Entregue o código, o DS atualizado, a matriz de cobertura e um relatório de antes e depois.** Inclua os comparativos de notificações e painéis laterais e um guia curto para reaplicar cada composição, com o componente, os tokens, as variantes e os locais onde já é utilizada. Para cada painel, mostre separadamente telas, instâncias e cenários aprovados sobre o total aplicável. Liste também itens pendentes, falhas, bloqueios e exclusões justificadas. Diferencie inspeção de código, teste automatizado, revisão visual isolada e validação autenticada. Um item bloqueado permanece no denominador. Só declare cobertura integral quando os registros e as evidências da revisão final a comprovarem.

Comece pela descoberta das rotas e pela leitura do Design System. Avance até concluir a implementação e a validação de todo o escopo acessível.
