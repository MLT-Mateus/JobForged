# Ocorrências de renderização ainda abertas

Três tentativas isoladas emitiram `removeChild: The node to be removed is not a child of this node`:

| Origem | Combinação | Observação |
|---|---|---|
| `final-full` | B09, 768×1024, claro | Montagem do shell incompleta; captura vazia. |
| `final-full` | B09, 1600×1000, claro | Montagem do shell incompleta; captura vazia. |
| `cohort-full` | E07, 1280×900, claro | Prévia aparece na captura, mas houve exceção de DOM; cenário permanece com falha. |

As primeiras usam o fingerprint `7409085…`; a terceira usa `c449408…`. Resultado original e evidências permanecem em `scenario-index.json`. Uma repetição posterior não converte essas tentativas em aprovação.

## Investigação

- B09: 12 combinações de tamanho/modo sem falha (`final-full-b09`).
- B09: 30 entradas com atraso de API de 0/50/250 ms e rastreamento da relação pai/filho do DOM, sem reprodução (`security-dom-probe`).
- B09 e E07: 100 entradas concorrentes com rastreamento de operações nativas do DOM, sem reprodução (`dom-trace`). Esse ensaio só captura imagem em falha, não reproduz integralmente a etapa de screenshot do lote de layout.
- B09 e E07: mais 12 combinações de cada rota pelo mesmo driver de layout, com capturas e rastreamento de `removeChild`, sem reprodução (`diagnostic-full-B09` e `diagnostic-full-E07`).

São 166 entradas adicionais. Isso demonstra intermitência e **não estabelece a causa**. Não há evidência suficiente para atribuí-la a extensão, tradução, React, dados ou autenticação. Nenhuma proteção global para ignorar exceções do DOM foi aplicada ao produto. Os drivers preservam a stack mesmo quando o restante da tela aparece; o rastreamento chama as operações nativas normalmente, sem suprimir erros, somente na bancada.

## Defeitos corrigidos e amostras

O retorno pequeno no erro de edição da vaga e o acesso estreito a Filiais no vazio eram defeitos reproduzíveis. Foram corrigidos com os componentes compartilhados e revalidados em E03–E07.

A fixture de reuniões usava o ID e depois um campo inexistente do organizador. A resposta real resolve `createdBy` a partir de `company_members.full_name` na migration 0085. A amostra foi corrigida para `full_name`, e as 12 renderizações E11 foram repetidas em `repair-full`. Isso corrige a amostra, sem alterar API ou dados reais.

O observador de cobertura v2 recortava shells fixos pela altura de layout zero do body. O v3 trata root/body como viewport; observações v2 não provam visibilidade. Alertas de prop de instrumentação em wrappers que podem ser Fragment pertencem à bancada, não ao bundle publicado.

## Fechamento pendente

Conferir B09 em Test com operador BackOffice autorizado/MFA e E07 com sessão empresarial, na revisão publicada. Se houver reprodução, preservar stack e sequência de rede/eventos antes de mudar o código. Falta de sessão não autoriza criar conta ou conceder privilégios para completar o ensaio. A revisão integral permanece aberta enquanto essas ocorrências e as demais condições pendentes da matriz não forem esclarecidas.
