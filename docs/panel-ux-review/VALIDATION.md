# Validação da revisão dos painéis

Fingerprint das fontes de produto: `7409085c6d8205d18f54af72add4a16e87135089de8b11ee751448345bc0f4f2`. A revisão Git publicada será registrada em PUBLICATION.md. A bancada usa dados sintéticos e só escuta em localhost. Os artefatos completos estão em `../outputs/panel-ux-review` no workspace; o índice versionado registra lote, cenário, arquivo e digest do resultado. As imagens comparativas principais estão versionadas em evidence/.

## Cobertura por painel

| Painel | Telas conferidas isoladamente / total | Definições observadas / total conservador | Definições vistas no viewport / total | Cenários técnicos aprovados / representados | Telas com aceite integral |
|---|---|---|---|---|
| empresa | 17 / 17 | 1073 / 2648 | 1073 / 2648 | 336 / 340 | 0 / 17 |
| backoffice | 10 / 10 | 460 / 973 | 460 / 973 | 198 / 200 | 0 / 10 |

Definições podem pertencer aos dois painéis; não somar os denominadores como itens exclusivos. Alcance de importação é conservador e inclui condições não renderizadas e chamadas de componentes sem atributos repassados. Elementos estruturais React sem DOM próprio são classificados separadamente, com justificativa; seus filhos permanecem no total. Bloqueios e não observados não são removidos. A aceitação integral de definições também permanece 0: observação automática não substitui revisão visual de todos os consumidores.

## Lotes finais

| Lote | Cenários / verificações | Resultado |
|---|---|---|
| final-full | 324 | 322 aprovados; 2 falhas |
| final-full-b09 | 12 | 12 aprovados; 0 falhas |
| final-error | 108 | 104 aprovados; 4 falhas |
| final-surfaces | 108 | 108 aprovados; 0 falhas |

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
