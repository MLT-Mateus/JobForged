# Auditoria anterior à implementação — evolução de videochamadas

Escopo: as 12 páginas do master prompt fornecido em 01/01/2027. Base auditada: `ae80190330700032ef4fa4c7afac040fd426ddee`. Evoluir a implementação existente e publicar exclusivamente em Test.

## Diagnóstico

- `MeetingRoomClient` apresenta cabeçalho, título, painel e iframe com margens/bordas. `VideoConferenceFrame` ainda habilita uma segunda etapa de pré-entrada. A API é recriada se o título muda, podendo reinicializar dispositivos.
- O ramo `public` do runtime SQL valida a sessão nativa, mas consulta empresa/permissões sem preparar os claims da requisição. O ramo `ticket` prepara esses claims corretamente. Isso explica por que o organizador pode ver o mesmo texto/espera do convidado antes de existir um participante, embora seu ticket tenha moderação correta.
- A criação não leva à sala: abre um diálogo e exige abrir outra aba e confirmar novamente. O parâmetro de intenção de entrada não poderá conceder moderação: a decisão continuará no backend.
- A lista mistura agendadas, preparadas, ativas e encerradas. Arquivar oculta registros sem uma consulta separada de histórico. Já existem status final, timestamps, worker de reconciliação e arquivamento lógico.
- IDs internos UUID, salas aleatórias de 256 bits com índice UNIQUE, chave idempotente por empresa, locks e controle de versão já existem. Não há unicidade por título/slug empresarial a remover. Preservar e ampliar os testes em vez de substituir esses mecanismos.
- Branding parcial via IFrame API. Completar pelas configurações oficiais e arquivos persistentes montados, sem alterar bundles upstream nem remover licença/NOTICE.
- O som aprovado de atenção existe em `status-sound.ts`: categoria `warning`, `/sounds/warning.wav`. Desabilitar somente o som nativo de knock e tratar o evento oficial com deduplicação por solicitação, preservando as ações visuais nativas de aprovar/rejeitar.
- Câmera/microfone pertencem ao iframe hospedado em `meet.test.jobforged.com`. Fazer outro getUserMedia na página central criaria uma segunda origem/captura. Usar uma única inicialização nativa, eventos oficiais e mensagens seguras; não simular permissão persistente nem armazenar tokens/dispositivos sensíveis.

## Preservações e implantação

Manter Jitsi stable-11653, controle HMAC, JWT curto por sala/revisão, revalidação nativa de sessão e permissão, lobby, encerramento persistente, LastN 4, teto global de seis, TURN/TLS 443 e n8n/outbox. Sem gravação, transcrição ou dependência nova. A nova migration deve ser aditiva e compatível com a imagem anterior. Aplicar pelo gate existente de backup/restauração/cópia cifrada. Alterações de branding somente no web de Test, com chamadas vazias, preservando os overrides TURN e controle. Live exige futura autorização e provisionamento independente.

## Validação planejada

Testes reais de SQL/Auth/REST para organizador, usuário externo, convidado, histórico, idempotência e sucessão de reuniões; testes de componente para única API, erros de dispositivos, notificação deduplicada e liberação de recursos; matriz responsiva 320/390/768/1280/844×390; integração Jitsi em Test com organizador direto, convidado retido/aprovado/rejeitado, mídia bidirecional e encerramento. Registrar separadamente simulação e limitações físicas do navegador/celular.
