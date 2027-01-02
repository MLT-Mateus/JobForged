# Publicação desta revisão

Destino autorizado: **Test**, pela branch `develop`. Live permanece fora do escopo de publicação.

O procedimento obrigatório é branch de tarefa → PR para develop → cinco checks verdes no HEAD exato → integração sem force push → workflow de develop. O workflow publica as imagens versionadas, solicita o backup Test cifrado externo, aplica o gate de migrations e implanta Test. A ausência de novas migrations nesta tarefa não dispensa o gate operacional existente.

Checks exigidos: Validar Auth e Storage nativos; Validar migrations e segurança SQL; Validar MCP operacional; Validar código e build; Validar Docker Live e Test.

O recibo da execução desta tarefa será mantido em `outputs/panel-ux-review/publication-receipt.json`, no workspace, com URL da PR, HEAD aprovado, merge SHA, run do workflow, estados dos jobs e health SHA de Test/Live. Enquanto esse recibo não existir e confirmar os resultados, este documento **não representa comprovação de publicação**. O resultado efetivo também é informado na conversa.

Referência Live a preservar: `3e54f953328b6af4329a4e70ab24a57b0a6672c5`. Contas conectadas, domínios e infraestrutura Live não devem ser alterados nesta execução. Git/API usa exclusivamente a identidade de desenvolvimento já autorizada.

Conferência autenticada posterior exige sessão disponível de empresa e de operador BackOffice autorizado/MFA. O resultado da bancada e a leitura de sessão anterior ao deploy não substituem essa conferência.
