# Revisão dos painéis Empresa e BackOffice

## Escopo e ponto de partida

Implementação iniciada em `5a5406cee72cbf83227369c1e00fd4cfbfc97da7`, em branch de tarefa. O [prompt recebido](IMPLEMENTATION-PROMPT.md) orienta o escopo; as regras operacionais aplicadas são as do `AGENTS.md`. Foram redescobertas 17 telas da Empresa, 10 destinos do BackOffice e 10 entradas alternativas. A Home e a Personalização mantêm suas estruturas aprovadas.

Esta entrega melhora os padrões compartilhados e os percursos representados na bancada. **Não declara cobertura integral de todas as condições do produto.** O [inventário](inventory.json), a [matriz](coverage.json), o [índice de cenários](scenario-index.json) e a [validação](VALIDATION.md) distinguem alcance potencial da fonte, renderização isolada, inspeção visual e acesso autenticado. Uma importação ou um teste verde não aprova automaticamente seus consumidores.

## Diagnóstico e implementação

| Tarefa | Problema e consequência | Solução implementada |
|---|---|---|
| Perceber novidades | Contador e lista competiam com o assunto; indisponibilidade podia parecer zero. | `NotificationButton` e `UnreadCount`: posição estável, total acessível completo, `99+` visual e estados separados de carregamento/erro/zero. |
| Ler notificações | Cartões, bordas e selos repetidos consumiam espaço; todos os destinos eram “Abrir”. | Lista contínua com ícone do módulo, título, contexto, recência, marca de leitura e ação nomeada. Mensagens longas expandem sem perder o conteúdo. |
| Atualizar a caixa | Atualização passiva podia interferir na leitura; filtro/página final exigiam tratamento. | Atualização passiva consulta contagem; lista muda por ação explícita. Marcação só após confirmação; abortos, erro/retentativa, filtro e retorno à página válida tratados. |
| Consultar uma ficha | Painéis estreitos e grupos com molduras repetidas dificultavam leitura. | `WidgetDialog size="reading"` com 560 px para notificações/candidaturas, espaço interno compartilhado; ficha de membro usa `dl.jf-detail-facts`. Detalhes curtos mantêm 440 px. |
| Usar camadas | Ajuda por hover cortada e Escape fechando camadas além da atual. | Geometria compartilhada em `useAnchoredPopover`, popover nativo, foco/toque/hover; Escape fecha a camada atual e devolve foco. |
| Personalizar o painel | Preferência global podia sobrepor regras da organização; pares de cores não eram sempre seguros. | Reuso de `usePortalTheme`, preferência por empresa, modo publicado e bloqueio de alternância. Contraste derivado na origem, sem alterar cores armazenadas. BackOffice mantém marca da plataforma. |
| Operar no celular | Alvos pequenos, seletor Quadro/Lista/Blocos cortado em 320 px e avatar oval. | Token de alvo 44 px aplicado aos controles compartilhados; seletor quebra dentro do contêiner; base flexível do avatar sincronizada com seu tamanho. |
| Preencher e revisar | Calendário com semântica de grid incompleta; ajuda/erro pouco associados; secundário da Agenda se misturava ao título. | Botões/dias com nomes e seleção acessíveis, grupos corretos, ajuda/erro associados, marca obrigatória decorativa e texto secundário em linha separada. |
| Retomar triagem | Página e parte do contexto não eram preservadas no retorno. | Página/filtros na URL e retorno restrito à triagem ou ao detalhe válido de vaga. |
| Abrir prévias | Prévia de personalização podia levar ao publicado; natureza privada pouco clara. | Prévia autenticada do rascunho salvo, com isolamento de empresa, retorno e mesmos componentes do portal. Prévia de vaga identifica que abrir não publica. |
| Mudar de contexto | Mudança de empresa/papel para a mesma pessoa podia conservar interface privada montada. | Fronteira de sessão remonta conteúdo privado ao trocar empresa/papel/escopo administrativo. Falha transitória oculta preservando o mesmo rascunho; expiração remove a interface privada. |
| Usar favoritos antigos | Entradas antigas podiam perder parâmetros ao redirecionar no runtime instalado. | Allowlist canônica no proxy, após o gate de domínio empresarial, preserva query e `returnTo`. Teste HTTP do Worker compilado cobre as dez entradas. |
| Confirmar operações internas | Nome da empresa podia não acompanhar a confirmação. | Descrições de edição/suspensão identificam a empresa original. Permissões do servidor e verificação adicional permanecem responsáveis pela autorização. |

Não foram adicionados kits visuais, serviços de autenticação, dependências de produto, migrations ou alterações de infraestrutura. O inventário de inputs foi regenerado; diferenças de linhas e correções históricas do inventário não representam novos campos de produto.

O fechamento de erro/vazio encontrou duas ações locais adicionais: retorno após falha de consulta da vaga e acesso a Filiais sem unidades cadastradas. Ambas adotam o botão existente, com identificação de nova aba e sem acesso duplicado no vazio. Os cinco consumidores de Vagas foram reabertos; o snapshot completo comprova que os demais contextos não mudaram nessa etapa.

## Comparativo com os mesmos dados

O ensaio técnico usa 43 notificações, 29 não lidas e relógio fixo em `2027-01-02T15:00:00Z`. Comparações em 390 e 1280 px, claro/escuro, nas caixas da Empresa/BackOffice e nas fichas de candidatura/membro. Dados integralmente sintéticos.

| Antes | Depois |
|---|---|
| ![Empresa antes](evidence/empresa-antes.png) | ![Empresa depois](evidence/empresa-depois.png) |
| ![BackOffice móvel antes](evidence/backoffice-antes.png) | ![BackOffice móvel depois](evidence/backoffice-depois.png) |
| ![Candidatura antes](evidence/candidatura-antes.png) | ![Candidatura depois](evidence/candidatura-depois.png) |
| ![Membro antes](evidence/membro-antes.png) | ![Membro depois](evidence/membro-depois.png) |

Com detalhes recolhidos, título e ícone permitem distinguir candidatura, agenda e comunicado; contexto permanece logo abaixo; o horário fica separado; o marcador e o peso identificam a leitura sem depender só da cor. “Ver candidatura”, “Ver agenda” e “Ler mensagem” indicam o próximo passo. O ícone indica apenas o **módulo do destino**, sem inferir urgência, evento ou pessoa pelo texto. Links desconhecidos mantêm sino genérico.

Na captura desktop, a lateral passou de 440 para 560 px e de três para quatro linhas completas de notificação. Em 390 px, ambas exibem três linhas completas, com o quarto assunto já reconhecível na nova composição. A mensagem extensa exige expansão para leitura integral nas duas versões. Isso é inspeção técnica das capturas, **sem participantes de pesquisa, cronometragem humana ou alegação de ganho de produtividade**.

## Biblioteca e catálogo

O [guia de reuso](REUSE.md) documenta componentes, tokens, variantes e consumidores. Widgets demonstra os mesmos componentes reais em quatro marcas e dois modos. Formulários mantém calendários, busca, upload e campos do produto. A verificação cobre estados desconhecidos, zero, números de um/dois dígitos e 100/1.250, não apenas o exemplo de 29.

Ícones reutilizados de `lucide-react`, já adotado pela biblioteca: `Bell` (notificação genérica), `UsersRound` (candidaturas), `CalendarDays` (agenda), `Video` (videochamadas), `BriefcaseBusiness` (vagas), `Check` (marcar leitura), `CheckCheck` (lida), `RefreshCw` (atualizar) e `ExternalLink` (nova aba). Nenhum ícone novo ou alteração de desenho compartilhado foi necessária. Nomes acessíveis acompanham a ação; ícones decorativos ficam ocultos à tecnologia assistiva.

## Critérios preservados

- Home: resumo, funil, oportunidades e atividade mantidos; zero real continua zero.
- Personalização: editor/prévia, grupos e publicação mantidos; a prévia privada não publica nem envia candidaturas.
- Financeiro: cobrança ainda indisponível não vira transação fictícia.
- BackOffice: pessoa, vínculo e empresa continuam separados; operações sensíveis mantêm confirmação e MFA.
- Vagas e candidatura: permissões de criar, editar, mover, decidir, currículo e anotações continuam controladas pelo servidor.
- Videochamadas e portal: apenas regressão de componentes compartilhados, sem reescrita da experiência imersiva ou mudança de infraestrutura.

## Referências e decisão de composição

Filtros e contagem permanecem separados da apresentação, conforme as tarefas comparadas em [Greenhouse](https://support.greenhouse.io/hc/en-us/articles/27104809835291-Talent-Filtering) e [Linear](https://linear.app/docs/display-options). Para tabelas e indicadores, foram consideradas as orientações de [tabelas do Carbon](https://carbondesignsystem.com/components/data-table/usage/) e [dashboards do Carbon](https://carbondesignsystem.com/data-visualization/dashboards/); manteve-se a composição aprovada quando ela já permitia comparar os registros.

Ajuda local, associação de erros e acesso às pendências seguem a tarefa descrita pelo [resumo de erros do GOV.UK](https://design-system.service.gov.uk/components/error-summary/). Recursos visuais aprovados foram preservados, usando as [orientações de ilustração da Atlassian](https://atlassian.design/foundations/illustrations/) como referência de escala/contexto, sem incorporar outra marca.

Contraste, tamanho de alvo e foco foram avaliados com [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [contraste não textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) e o padrão de [diálogo modal da APG](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). Axe e automação não substituem avaliação com leitor de tela e dispositivos reais.

## Limites e continuidade

Três tentativas tiveram exceção intermitente de DOM. As repetições passaram, mas a causa não foi estabelecida; continuam abertas em [DIAGNOSTICS.md](DIAGNOSTICS.md). O [índice visual](visual-review.json) identifica as 27 capturas representativas efetivamente inspecionadas, sem aprovar automaticamente todos os estados da rota.

Os totais finais e pendências estão em [VALIDATION.md](VALIDATION.md). A bancada bloqueia mutações do BackOffice não modeladas com 503; isso permite verificar erro e preservação dos dados, sem simular sucesso administrativo real. Sessões reais disponíveis só são usadas com seus próprios papéis. Não foram criadas contas nem concedidas permissões para preencher a matriz.

Definições não observadas, condições de dados ainda não reproduzidas, leitores de tela e celulares físicos permanecem pendentes no denominador. Evidências antigas ou produzidas antes da última alteração de fonte não encerram a revisão final. A publicação deve seguir PR, cinco gates no HEAD exato, integração em develop, backup, migrations gate e health SHA de Test. Live exige aprovação própria e não faz parte desta publicação.
