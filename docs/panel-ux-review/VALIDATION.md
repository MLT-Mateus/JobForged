# Validação da revisão dos painéis

Fingerprint das fontes de produto: `c44940867a6a17b3f28ff151195ac5992eed8f895e5f9193b76ec9f2d5c19568`. A revisão Git publicada será registrada em PUBLICATION.md. A bancada usa dados sintéticos e só escuta em localhost. Os artefatos completos estão em `../outputs/panel-ux-review` no workspace; o índice versionado registra lote, cenário, arquivo e digest do resultado. As imagens comparativas principais estão versionadas em evidence/.

## Cobertura por painel

| Painel | Telas conferidas isoladamente / total | Definições observadas / total conservador | Definições vistas no viewport / total | Cenários técnicos aprovados / representados | Telas com aceite integral |
|---|---|---|---|---|
| empresa | 17 / 17 | 1208 / 2652 | 1084 / 2652 | 725 / 726 | 0 / 17 |
| backoffice | 10 / 10 | 566 / 973 | 461 / 973 | 358 / 360 | 0 / 10 |

Definições podem pertencer aos dois painéis; não somar os denominadores como itens exclusivos. Alcance de importação é conservador e inclui condições não renderizadas e chamadas de componentes sem atributos repassados. Elementos estruturais React sem DOM próprio são classificados separadamente, com justificativa; seus filhos permanecem no total. Bloqueios e não observados não são removidos. A aceitação integral de definições também permanece 0: observação automática não substitui revisão visual de todos os consumidores.

## Lotes finais

| Lote | Cenários / verificações | Resultado |
|---|---|---|
| final-full | 324 produzidos | 250 aprovados / 252 efetivos |
| final-full-b09 | 12 produzidos | 0 aprovados / 0 efetivos |
| final-error | 108 produzidos | 88 aprovados / 88 efetivos |
| final-empty | 108 produzidos | 88 aprovados / 88 efetivos |
| final-journeys | 78 produzidos | 48 aprovados / 48 efetivos |
| final-interactions | 180 produzidos | 156 aprovados / 156 efetivos |
| final-surfaces | 108 produzidos | 88 aprovados / 88 efetivos |
| final-contexts | 104 produzidos | 104 aprovados / 104 efetivos |
| final-notifications | 254 produzidos | 254 aprovados / 254 efetivos |
| final-controls | 30 produzidos | 30 aprovados / 30 efetivos |
| final-accessibility | 58 produzidos | 58 aprovados / 58 efetivos |
| cohort-full | 60 produzidos | 59 aprovados / 60 efetivos |
| cohort-error | 20 produzidos | 20 aprovados / 20 efetivos |
| cohort-empty | 20 produzidos | 20 aprovados / 20 efetivos |
| cohort-journeys | 30 produzidos | 30 aprovados / 30 efetivos |
| cohort-interactions | 24 produzidos | 24 aprovados / 24 efetivos |
| cohort-surfaces | 20 produzidos | 20 aprovados / 20 efetivos |
| diagnostic-full-E07 | 12 produzidos | 0 aprovados / 0 efetivos |
| diagnostic-full-B09 | 12 produzidos | 0 aprovados / 0 efetivos |
| repair-full | 12 produzidos | 12 aprovados / 12 efetivos |

A atualização final foi limitada aos arquivos: app/components/jobs/JobBranchesField.tsx, app/components/jobs/JobWizardClient.tsx. O snapshot de todos os arquivos de produto verifica que o restante não mudou; o grafo reabre A03, E03, E04, E05, E06, E07. Evidências anteriores só são reutilizadas fora desse alcance. Casos substituídos permanecem no índice, vinculados ao novo registro; ausências de substituição continuam pendentes. CSS, ativos ou lógica não JSX reabririam conservadoramente todas as rotas.

## Ocorrências abertas

As tentativas malsucedidas não são apagadas por uma repetição que passou:
- E07 — cohort-full/55: ["Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node."]. Diagnósticos relacionados: diagnostic-full-E07/0, diagnostic-full-E07/1, diagnostic-full-E07/2, diagnostic-full-E07/3, diagnostic-full-E07/4, diagnostic-full-E07/5, diagnostic-full-E07/6, diagnostic-full-E07/7, diagnostic-full-E07/8, diagnostic-full-E07/9, diagnostic-full-E07/10, diagnostic-full-E07/11.
- B09 — final-full/295: "TimeoutError: locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n\u001b[2m  - waiting for locator('.admin-shell') to be visible\u001b[22m\n". Diagnósticos relacionados: final-full-b09/0, final-full-b09/1, final-full-b09/2, final-full-b09/3, final-full-b09/4, final-full-b09/5, final-full-b09/6, final-full-b09/7, final-full-b09/8, final-full-b09/9, final-full-b09/10, final-full-b09/11, diagnostic-full-B09/0, diagnostic-full-B09/1, diagnostic-full-B09/2, diagnostic-full-B09/3, diagnostic-full-B09/4, diagnostic-full-B09/5, diagnostic-full-B09/6, diagnostic-full-B09/7, diagnostic-full-B09/8, diagnostic-full-B09/9, diagnostic-full-B09/10, diagnostic-full-B09/11.
- B09 — final-full/299: "TimeoutError: locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n\u001b[2m  - waiting for locator('.admin-shell') to be visible\u001b[22m\n". Diagnósticos relacionados: final-full-b09/0, final-full-b09/1, final-full-b09/2, final-full-b09/3, final-full-b09/4, final-full-b09/5, final-full-b09/6, final-full-b09/7, final-full-b09/8, final-full-b09/9, final-full-b09/10, final-full-b09/11, diagnostic-full-B09/0, diagnostic-full-B09/1, diagnostic-full-B09/2, diagnostic-full-B09/3, diagnostic-full-B09/4, diagnostic-full-B09/5, diagnostic-full-B09/6, diagnostic-full-B09/7, diagnostic-full-B09/8, diagnostic-full-B09/9, diagnostic-full-B09/10, diagnostic-full-B09/11.

Os lotes têm unidades diferentes: uma tarefa com várias ações, uma renderização ou uma asserção de contador. Não equivalem a participantes, clientes ou testes com hardware. Dimensões de layout: 320×740, 390×844, 768×1024, 1280×900, 1600×1000 e 844×390; modos claro/escuro. Marcas: padrão, muito clara, muito escura e saturada nas camadas selecionadas.

## Métodos e confiabilidade

- Código: inventário de rotas/JSX, consumidores potenciais, condições e diff; testes de contratos, autorização/RLS e redirecionamentos no build.
- Bancada: React e componentes reais, transporte local sintético. Mutações não modeladas falham explicitamente; testes de erro e preservação de rascunho não são sucessos reais do servidor.
- Observação DOM: registros antigos do método sem interseção podem incluir itens fora da captura; identificados como tal. Observação v3 intersecta viewport/scroll, trata o root/body como viewport e percorre prévias same-origin. A v2 descartava erroneamente shells fixos contra body de altura zero; seus IDs não entram como prova de viewport.
- Visual: leitura técnica das capturas das 27 telas, comparativos de notificações/candidaturas/membro e conferência dos dois defeitos de geometria encontrados nessa leitura. O relatório registra o que foi mantido e alterado; capturas não aprovam automaticamente cada ramo condicional.
- Acessibilidade: axe com tags WCAG A/AA nas páginas/camadas e interação por teclado. Não é certificação, nem substitui leitor de tela.
- Teclado móvel: VisualViewport, panning, rotação, redimensionamento e iframes simulados. Nenhum teste foi declarado como teclado/celular físico.

## Pendências e bloqueios

- Validação autenticada da revisão publicada: exige sessão disponível com o papel correspondente; BackOffice também exige operador autorizado e MFA. Nenhuma conta ou permissão foi criada para o ensaio.
- Sucesso de operações administrativas reais, envio parcial de fotos e efeitos externos: não exercitados contra clientes; bancada preserva dados reais.
- Condições não observadas e chamadas sem correspondência runtime permanecem por ID em coverage.json, com consumidores pendentes. Nenhum desses itens é aprovado apenas por compartilhar arquivo/CSS.
- Leitores de tela, navegadores representativos adicionais e dispositivos móveis físicos permanecem pendentes.
- Publicação e saúde de Test devem ser conferidas em PUBLICATION.md; a autorização permanente de Test não permite modificar Live.

## Reprodução

```sh
node scripts/audit-panel-ui.mjs
node tests/visual-panels/server.mjs
# Em outro terminal, com Playwright e browser configurados conforme o README:
PANELS_MATRIX=full node tests/visual-panels/routes.mjs
node scripts/reconcile-panel-ui.mjs
node scripts/report-panel-ui.mjs
```

O inventário suporta `--require-complete`: o comando deve continuar falhando enquanto houver aceite pendente, inclusive quando todos os ensaios isolados passarem. Isso impede um fechamento indevido por contagem de imports. Novas mudanças de produto invalidam o fingerprint; novas evidências devem ser produzidas antes do aceite.

## Verificações do projeto e regressões compartilhadas

`panel-ux-check-final.log`: lint, tipos, build e 154 testes aprovados na árvore final. Os testes de HTTP do Worker compilado incluem as dez entradas alternativas; não foram aceitos apenas por leitura do código.

| Regressão isolada | Resultado e limite |
|---|---|
| Recrutamento | 12 verificações: pendências, foco, rascunho/publicação em memória e PDF sintético; repetidas após as duas correções locais de Vagas. |
| Portal | 26 combinações de diálogo/teclado e fallback, mais 8 de iframe/teclado do pai. VisualViewport simulado; sem teclado físico. |
| Assistente de vagas | 12 tamanhos/modos, zoom de 200%, compositor, envio multilinha e preservação da leitura. Streams e mídia sintéticos. |
| Videochamadas | 10 combinações do workspace/editor e 10 da entrada pública; sem provedor ou mídia reais nesta revisão. |

Esses resultados verificam componentes reais com transporte sintético. Os testes compartilhados fora de Vagas permanecem ligados à árvore 7409085, cujas únicas diferenças para a final estão nos dois consumidores locais listados no cohort. Os ensaios afetados foram repetidos. Leitura técnica das 27 capturas representativas está identificada em [visual-review.json](visual-review.json). Os dez comparativos versionados têm digests em [evidence/INDEX.json](evidence/INDEX.json).

As três exceções intermitentes de renderização continuam abertas, mesmo com as 166 entradas adicionais sem reprodução. Veja [DIAGNOSTICS.md](DIAGNOSTICS.md). Nenhum resultado aqui equivale a sucesso autenticado de gravação do BackOffice ou a aceite para Live.
