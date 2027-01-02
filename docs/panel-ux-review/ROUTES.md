# Matriz de rotas e tarefas

Método: componentes reais com APIs sintéticas locais. As quantidades abaixo são cenários automatizados representados, não aprovação integral de cada tela. Instâncias condicionais e sessão autenticada permanecem na matriz JSON.

| ID | Rota | Tarefa conferida | Cenários técnicos aprovados / representados | Aceite integral |
|---|---|---|---|---|
| B01 | `/backoffice` | Pendências e indicadores parciais | 20 / 20 | Pendente |
| B02 | `/backoffice/empresas` | Busca, situação e ficha da empresa | 20 / 20 | Pendente |
| B03 | `/backoffice/empresas/[companyId]` | Dados, Equipe, Convites e Gestão | 20 / 20 | Pendente |
| B04 | `/backoffice/usuarios` | Conta global, empresa e vínculo | 20 / 20 | Pendente |
| B05 | `/backoffice/convites` | Destinatário, validade e situação | 20 / 20 | Pendente |
| B06 | `/backoffice/comunicacao-interna` | Banners, comunicados, rascunho e audiência | 20 / 20 | Pendente |
| B07 | `/backoffice/configuracoes` | Informações da plataforma e recuperação do editor | 20 / 20 | Pendente |
| B08 | `/backoffice/auditoria` | Autor, alvo, data, filtros e detalhe | 20 / 20 | Pendente |
| B09 | `/backoffice/seguranca` | Verificação adicional e recuperação | 18 / 20 | Pendente |
| B10 | `/backoffice/integracoes` | Configuração, destinos e erro preservando edição | 20 / 20 | Pendente |
| E01 | `/app/home` | Pendências, indicadores e próximos passos | 20 / 20 | Pendente |
| E02 | `/app/dashboards` | Distribuição, exemplo identificado e dados da empresa | 20 / 20 | Pendente |
| E03 | `/app/vagas` | Busca, situação, apresentação e retorno | 20 / 20 | Pendente |
| E04 | `/app/vagas/nova` | Etapas, assistência, pendências e rascunho | 20 / 20 | Pendente |
| E05 | `/app/vagas/[jobId]` | Vaga, candidaturas, avisos e configurações | 20 / 20 | Pendente |
| E06 | `/app/vagas/[jobId]/editar` | Conteúdo existente, correção e saída | 16 / 20 | Pendente |
| E07 | `/app/vagas/[jobId]/preview` | Prévia privada e retorno à edição | 20 / 20 | Pendente |
| E08 | `/app/filiais` | Unidades, cadastro, fotos e vínculos | 20 / 20 | Pendente |
| E09 | `/app/candidaturas` | Triagem, ficha, anotações, histórico e movimento | 20 / 20 | Pendente |
| E10 | `/app/agenda` | Lista/calendário, período, responsável e vínculo | 20 / 20 | Pendente |
| E11 | `/app/videochamadas` | Estados, criação e operações de reunião | 20 / 20 | Pendente |
| E12 | `/app/personalizacao` | Elementos, textos, marca, endereço e prévia | 20 / 20 | Pendente |
| E13 | `/app/personalizacao/previa` | Prévia privada nos três tamanhos | 20 / 20 | Pendente |
| E14 | `/app/administradores` | Identidade, vínculo, função, convite e confirmação | 20 / 20 | Pendente |
| E15 | `/app/financeiro` | Plano e cobrança indisponível | 20 / 20 | Pendente |
| E16 | `/app/configuracoes` | Dados, preferências e histórico | 20 / 20 | Pendente |
| E17 | `/app/minha-conta` | Dados pessoais, vínculo e segurança | 20 / 20 | Pendente |

## Entradas alternativas

As dez entradas são redirecionamentos 307 canônicos no proxy, após a validação do host. O destino conserva busca, vista, paginação, parâmetros repetidos e retorno. O teste do Worker compilado e o teste do helper estão versionados.

- `/home` → `/app/home`.
- `/dashboards` → `/app/dashboards`.
- `/vagas` → `/app/vagas`.
- `/agenda` → `/app/agenda`.
- `/candidaturas` → `/app/candidaturas`.
- `/administradores` → `/app/administradores`.
- `/financeiro` → `/app/financeiro`.
- `/configuracoes` → `/app/configuracoes`.
- `/minha-conta` → `/app/minha-conta`.
- `/personalizacao` → `/app/personalizacao`.

## Estados e camadas

`scenario-index.json` identifica a combinação e seus arquivos de evidência. `coverage.json` relaciona a definição JSX à observação e aos consumidores ainda pendentes. Linhas repetidas não multiplicam definições; alterações de estado, modo, largura, permissão e marca são cenários separados.

Carregamento, erro, vazio, expiração e verificação adicional são fixtures explícitas. As operações do BackOffice sem modelo local retornam 503; o teste desse erro não comprova gravação real nem autorização administrativa.
