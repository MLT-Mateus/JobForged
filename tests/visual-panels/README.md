# Revisão isolada dos painéis

Execute a partir da raiz do checkout:

```sh
node scripts/audit-panel-ui.mjs
node tests/visual-panels/server.mjs
```

A bancada escuta somente em `http://127.0.0.1:5192`. Renderiza os componentes reais, com APIs sintéticas locais. Não usa contas, credenciais ou dados de clientes, não encaminha requisições a Test/Live e não muda permissões. BackOffice e operações não simuladas recusam mutações com 503 de propósito; apenas as fixtures explicitamente modeladas simulam alterações em memória.

`?role=owner|admin|member|platform`, `?theme=light|dark`, `?brand=default|light|dark|saturated` e `?scenario=empty|error|mfa|security-fresh|session-expired` selecionam os contextos locais. Esses parâmetros não existem no produto publicado.

Scripts de validação usam Playwright instalado no ambiente (`PLAYWRIGHT_MODULE`) e, opcionalmente, um executável por `TEST_BROWSER`. `PANELS_OUTPUT` e `PANELS_PREVIEW` permitem separar artefatos e baseline.

| Script | Escopo |
|---|---|
| `routes.mjs` | `PANELS_MATRIX=full`: 27 rotas × seis dimensões × dois modos. `states` aceita `PANELS_STATE`; `PANELS_ROLE` troca o perfil. Mede overflow, alvos e elementos observados; não substitui leitura visual. |
| `interactions.mjs` | Tarefas de abas, vistas, assistentes, fichas, confirmações, erro e preservação de rascunho. `PANELS_SCENARIO` restringe o diagnóstico por regex. |
| `notifications.mjs` | Totais 0/1/9/10/99/100/1.250, desconhecido/erro, última página filtrada, confirmação de leitura, foco e tema. |
| `accessibility.mjs` | Axe com tags WCAG A/AA. `PANELS_A11Y=all` percorre as 27 telas. Requer axe-core instalado localmente; não é uma certificação WCAG. |
| `contexts.mjs` | Marcas contrastantes em camadas e viewport visual/teclado simulados. `PANELS_CONTEXT=palette|keyboard` separa os lotes. Não equivale a celular ou leitor de tela real. |
| `capture.mjs` | Comparativos de cabeçalho/lateral com os mesmos dados e quantidades. Baseline deve ser um checkout separado da revisão de partida. |
| `comparisons.mjs` | Dois inboxes e fichas de candidatura/membro, 390/1280, claro/escuro. Mesmos 43 itens, 29 não lidos e relógio fixo. Registra largura do viewport separada de `dialogWidth`. |
| `surfaces.mjs` | Exploração sem gravação de abas/etapas, detalhes, seletores e aberturas permitidas. Registra cada passo; não constitui prova de todas as condições possíveis do servidor. |
| `journeys.mjs` | Perfis empresariais admin/member, menu móvel/recolhido e fronteira de privacidade. `PANELS_ROUTE=E03` restringe as rotas, mantendo os testes de sessão/navegação. |
| `controls.mjs` | Controles reais do DS, axe nos calendários e regressão geométrica de avatar/Agenda. Cinco dimensões e dois modos. |

O plugin local de cobertura acrescenta somente atributos inertes `data-jf-review*`; não integra a configuração de build do produto. Os manifestos registram o fingerprint das fontes antes/depois. Uma mudança durante um lote torna a evidência desse lote desatualizada para aceite final. Não aceite automaticamente screenshots novas como referência: inspecione as diferenças e registre a decisão.

Para conciliar, use `node scripts/reconcile-panel-ui.mjs` e `node scripts/report-panel-ui.mjs`. `PANELS_EVIDENCE` muda a raiz dos artefatos. Os nomes `final-*` são os lotes admitidos; lotes ausentes, incompletos ou com fonte diferente são rejeitados. A observação de viewport v3 trata o overflow especial de body/html: shells fixos podem ter contêineres com altura de layout zero. Observações v2 não são aceitas como evidência visível.

Axe usa a instalação local de `axe-core`; Playwright e axe não são dependências do bundle do produto. A revisão utilizou Node 22.24 e Chrome headless iniciado separadamente, sem conexão com a janela ou perfil de navegação do usuário. Os cenários de teclado substituem VisualViewport na bancada; isso não testa o teclado físico do sistema.

O inventário conserva itens não observados e consumidores potenciais. `node scripts/audit-panel-ui.mjs --require-complete` sinaliza aceitações pendentes mesmo com automação aprovada. Não atribua `approved` por importação, por ausência de erro ou por compartilhar o componente com uma tela conferida.
