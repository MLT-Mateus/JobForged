# Composições dos painéis

A biblioteca em `app/components/ui` e o catálogo `/design-system` continuam sendo a fonte de verdade. Os exemplos de Widgets usam os mesmos componentes importados pelas telas. Não copie o HTML ou o CSS do catálogo para um módulo.

| Responsabilidade | Implementação | Contrato e composição | Usos |
|---|---|---|---|
| Novidades no cabeçalho | `NotificationButton`, `UnreadCount` | Botão estável de 56 × 48, contador decorativo de 20 px, total integral no nome acessível. `null` representa total desconhecido; zero é confirmado. Não use `StatusBadge` como contador. | Empresa, BackOffice; contador também no acesso/Perfil do portal. |
| Leitura da caixa de entrada | `NotificationPanel` | Recebe itens, filtro, página, estado, callbacks e paginação. A tela consulta e autoriza. Lista contínua, título/contexto/tempo; expansão preserva a mensagem integral. Destino conhecido classifica apenas o módulo. | `NotificationBell` nos dois painéis e `PublicPortalAccount`. |
| Leitura contextual | `WidgetDialog kind="drawer" size="reading"` | 560 px, limitado ao viewport visual. Detalhe curto usa o padrão de 440 px. `controls` contém filtro/abas gerais; `footer` só recebe ações do conjunto. O corpo concentra a rolagem. | Notificações e ficha de candidatura; demonstração em Widgets. |
| Dados de um registro | `dl.jf-detail-facts`, `DisplayValue`, `StatusBadge` | Rótulo e valor em grupos sem cartões individuais. Ausência, carregamento e indisponibilidade são explícitos. Conteúdo longo quebra dentro da coluna. | Membro empresarial, empresa no BackOffice e Widgets. |
| Opções e dicas ancoradas | `FocusPopover`, `StatusBadge description`, `useAnchoredPopover` | Geometria compartilhada; reposiciona no viewport, responde à rolagem e usa a camada nativa de popover. Escape fecha a camada atual. Ajuda funciona por foco, toque e hover. | Filtros, ações por linha, funções de membros e catálogo. |
| Apresentação de uma coleção | `CollectionViewSwitch` | Lista/Blocos/Quadro preservam nomes e alvos de 44 px. Os botões quebram de linha conforme o espaço do contêiner. | Vagas, candidaturas, filiais, equipe e BackOffice. |
| Retomada da triagem | `useUrlFilter`, `useUrlPage`, `useCollectionNavigation` | Filtros e página na URL; `returnTo` restrito à coleção ou ao detalhe de vaga válido. Não guardar dados pessoais em parâmetros. | Candidaturas, detalhe de vaga e Agenda. |

## Tokens e temas

- `--jf-ui-hit-target` define o alvo mínimo de 44 px. Ícones e trilhos podem ser menores dentro desse alvo; não reduza o botão junto com o desenho.
- `--jf-ui-drawer-width` e `--jf-ui-drawer-reading-width` definem as larguras por tarefa. `WidgetDialog` resolve o espaço disponível e as áreas seguras.
- Cabeçalho, controles, corpo e rodapé usam `--widget-gutter`, derivado de `space-6` e `space-4`; o viewport reduzido aplica a adaptação compartilhada.
- `--jf-ui-surface*`, `--jf-ui-text*`, `--jf-ui-border*`, `--jf-ui-brand*`, `--jf-ui-accent` e `--jf-ui-on-accent` representam funções. Não aplicar um hexadecimal empresarial diretamente a um texto ou ícone de página.
- `brandingStyle`/`paletteFor` e `color-contrast.ts` derivam pares legíveis, preservando a escolha armazenada. Sucesso, atenção e perigo mantêm seu significado.
- A Empresa reutiliza `usePortalTheme`: preferência por organização, modo publicado/sistema e permissão de alternância. O BackOffice mantém a preferência da plataforma. Prévia recebe a marca no contêiner dela.
- Widgets demonstra marca padrão, muito clara, muito escura e saturada. Troque também o modo, abra a lateral e confira foco, borda e leitura.

## Atualizações futuras

Uma correção local só preserva evidências fora do seu alcance com prova: `cohort-baseline.json` contém o snapshot completo, `cohort-transition.json` lista a mudança exata e `panel-evidence-cohort.mjs` confere digests e grafo. As duas ações locais de Vagas reabrem E03–E07 e A03. CSS, ativos ou lógica não JSX reabrem conservadoramente todas as rotas. Registros substituídos continuam no índice; combinações sem nova evidência permanecem no denominador.

Rode `node scripts/audit-panel-ui.mjs` para redescobrir rotas, definições e consumidores potenciais. O inventário é conservador: importação não prova renderização, e renderização isolada não prova autenticação nem gravação no servidor. Não transforme uma ocorrência não observada em “não aplicável” sem justificativa.

Depois de mudar um componente, reabra a validação de seus consumidores, incluindo prévias e páginas públicas afetadas. As bancadas só escutam em localhost e usam dados sintéticos; não retire o bloqueio de gravação do BackOffice para produzir um falso sucesso. Consulte `VALIDATION.md` e a matriz para o estado real da entrega.
