# Videochamadas: arquitetura, Test e promoção

O módulo é independente da Agenda. Não envia e-mail, convite automático ou notificação. Não grava, transcreve, analisa candidatos nem usa IA.

## Operação

- Gestão: `/app/videochamadas`; permissões `meetings.view` e `meetings.manage`. Titular mantém controle; administradores com concessões explícitas precisam receber as novas permissões. Candidato e BackOffice não ganham gestão empresarial.
- Participação: `/reuniao/jf<64 caracteres hexadecimais>`. O link compartilhado aponta para o aplicativo, que autoriza a entrada e mantém a identidade publicada da empresa. Nunca compartilhar URL com JWT.
- Equipe: exige vínculo ativo e permissão de visualização. Organizador: exige também gestão. Convite por link: permite solicitar entrada como convidado, com nome, sem privilégio de moderação; a entrada depende de aprovação no lobby.
- Criar ou agendar usa modal. Duração é uma estimativa. Agendamento e edição preservam a sala; depois de preparar uma sala, alterações ficam limitadas às ações operacionais disponíveis.
- Iniciar prepara o acesso; não implica presença real. Em andamento depende de ocupação observada no Prosody. Sair ou fechar a aba não encerra a reunião para todos.
- Encerrar/cancelar bloqueia novas admissões imediatamente. O estado final só é registrado após confirmação do controle do Prosody. Falhas mantêm o comando pendente e o worker o repete. Arquivar exige estado final e preserva histórico.
- Limites operacionais conservadores: duas salas abertas, até seis pessoas no total do ambiente e até quinhentos registros não arquivados por empresa. O ensaio de doze não completou a validação sustentada de cliente; o limite inicialmente configurado foi reduzido. Não considerar doze homologados apenas porque a ponte registrou a presença dos participantes.
- A política do servidor limita cada receptor a quatro fontes de vídeo remotas; a interface acompanha esse orçamento. A ordem VP8/H264/VP9/AV1 evita priorizar AV1 por software nos navegadores compatíveis, mantendo a adaptação nativa de bitrate e resolução. Áudio/presença dos demais permanecem disponíveis. Ampliar a capacidade exige novo ensaio com gerador separado e homologação, sem assumir doze vídeos HD nem duas salas de seis simultâneas nesta VPS compartilhada.

## Infraestrutura separada

Stack Test `jbfd-meet-test`, raiz `/opt/jbfd/meet-test`, domínio `https://meet.test.jobforged.com`, UDP 10000. Quatro imagens oficiais da mesma release `stable-11653`: Web, Prosody, Jicofo e JVB. O Compose oficial é baixado com checksum fixo por `deploy/jitsi/setup-test.py`; um override limita RAM/CPU, logs e redes. Java tem heaps limitados. Não há gravação/Jibri ou transcritor.

Somente Web participa da rede do Traefik. Apenas mídia UDP é publicada diretamente; diagnósticos Java, XMPP e HTTP de controle ficam internos. O proxy e os demais serviços não precisam reiniciar. Os volumes de configuração/estado persistem e os serviços usam `unless-stopped`. Jitsi Test não usa banco, segredo, rede interna ou volume de Live.

`setup-test.py` provisiona somente Test e se recusa a substituir um Compose diferente. `configure-test.py`, executado de uma revisão imutável, instala `mod_jbfd_control.lua` e prepara variáveis protegidas de Test. O aplicativo só recebe a configuração quando publicado pelo pipeline existente. Os scripts não oferecem destino Live.

### Redes restritas: TURN de Test

`setup-turn-test.py` adiciona Coturn oficial `4.19.2-r0-alpine`, fixado pelo digest `974824bdefa8759b7aa4508daf5066fdd9f5411e925055b6132fb2904aecca01`. O instalador exige DNS de Test, ausência de reuniões abertas/conexões nativas e sub-rede sem conflito; não aceita destino Live.

- Endpoint: `turns:turn.test.jobforged.com:443?transport=tcp`. TLS termina no Traefik existente, por um novo router TCP com **HostSNI exato**, certificado e renovação ACME; não há catch-all nem restart do proxy compartilhado.
- Coturn não publica portas no host. A conexão privada do proxy chega à porta 3478/TCP; mídia permanece cifrada por DTLS/SRTP entre navegador e JVB. Relay UDP interno 49160–49231, sem expor essa faixa na VPS.
- Rede exclusiva `jbfd-meet-test-turn`, `192.168.240.0/28`, Coturn `.2` e JVB `.3`; somente esse JVB é permitido como peer. IPv4/IPv6 restantes, multicast, loopback e relay TCP são bloqueados. Portas de mídia de outros projetos não são destinos do relay.
- Autenticação REST efêmera distribuída pelo Prosody/XEP-0215, validade de 24 h para suportar reuniões longas; segredo persistente de Test gerado só na VPS. Não incluir senha fixa em `config.js`. Admissão à conferência e heartbeat continuam exigindo ticket/sessão válidos mesmo quando a conexão usa TURN.
- Cota de 32 allocations e limites de 1 MB/s por allocation e 6 MB/s agregados em cada sentido. Recursos: 128 MB / 0,25 CPU / 64 PIDs; usuário não-root, filesystem somente leitura e `no-new-privileges`. A imagem oficial exige `NET_BIND_SERVICE` no bounding set para executar seu binário com file capabilities; todas as demais capabilities são removidas. Isso não publica portas adicionais.
- A pasta montada em `/config` no JVB permite leitura pelo UID oficial 1000; `custom-jvb.conf` define `videobridge.cc.jvb-last-n = 4`. O instalador recusa substituir configuração customizada desconhecida. Recriação/restart de teste exige sala vazia.
- Sempre incluir `-f /opt/jbfd/meet-test/turn.override.yml` nos comandos Compose quando instalado. `setup-test.py` e `configure-test.py` já preservam esse override; omiti-lo pode remover a rede/advertisement do relay.

TURN/TLS atende o cenário sem UDP quando TCP/TLS 443 para esse hostname é permitido. Não garante passagem em proxy HTTP estrito, inspeção que bloqueie WebRTC, DNS negado ou rede sem acesso. Solicitar homologação específica da rede; não desabilitar as proteções corporativas.

## Segurança e consistência

- Sessão HttpOnly e identidade nativas existentes. A empresa é derivada no servidor; `companyId` do formulário serve apenas para detectar troca de contexto.
- Tabelas privadas com RLS e sem grants de leitura/escrita direta. CRUD por RPC autenticada. Estados vindos do provedor e autorizações de convidados usam função privada acessível somente ao gateway, cujo endpoint aceita o BFF pela identidade de rede existente.
- Criação com chave de idempotência, hash canônico do documento, lock transacional e UNIQUE por empresa/chave. Sala gerada com 256 bits aleatórios, UNIQUE e recuperação de colisão. Edição usa versão esperada.
- JWT HS256 assinado no backend, sala e domínio exatos, validade inicial de 120 segundos, ID do ticket, revisão e empresa. Segredo nunca vai ao frontend; o JWT transitório fica apenas na memória da tela/iframe. Não usar curingas de sala nem permitir token vazio.
- Prosody verifica ticket, empresa e revisão antes da admissão. Consulta assinada ao backend revalida sessão/permissões; heartbeat repete a conferência aproximadamente a cada 15 segundos e remove acessos revogados. Falha da consulta nega a admissão/continuação. Lobby em espera tem limite operacional de quinze minutos; um novo acesso pode ser solicitado depois.
- Controle HTTP interno com HMAC SHA-256, comparação constante, timestamp e nonce de uso único. Revisão monotônica impede que uma abertura atrasada reverta encerramento mais novo. A negativa é persistida antes de destruir a sala.
- O host HTTP do componente MUC é o alias Docker privado (`http_host`), sem depender de sobrescrever o header Host no fetch. Callbacks assinados e o worker informam explicitamente o hostname canônico do aplicativo para atravessar sua política existente de roteamento. Não há exceção para domínios desconhecidos no proxy público.
- Conflitos de negócio usam `PT409`, sem sinalizar falha transitória de serialização ao PostgREST. A migration corretiva `0086_meeting_conflicts_no_retry.sql` preserva a `0085` já aplicada. O teste nativo de Auth/REST verifica o retorno 409 imediato usando PostgREST real.
- A proteção por aprovação é monotônica: uma abertura atrasada não desativa o lobby. `0087_meeting_lobby_consistency.sql` impede que respostas de proteção antigas confirmem comandos novos e exige proteção confirmada na admissão de convidados. Participantes aguardam a presença do organizador antes de receber um ticket; somente organizadores autorizados podem criar a sala XMPP. Falha ao ativar o lobby nega a entrada.
- Native `endConference` é observado separadamente de uma sala que apenas ficou vazia. O endpoint de controle usa `room:destroy` no servidor para encerrar sem depender da janela do organizador.
- Sem atualização recente, o painel mostra “Último estado” e retira a sala dos indicadores de atividade confirmada. Atualização de listagem/entrada é periódica e pausada em aba oculta; usa sessão passiva e não renova inatividade silenciosamente.
- O worker trata exclusivamente reuniões e eventos deste módulo. Não altera domínio, DNS, publicação, disponibilidade ou cadastro dos portais empresariais.

## Banco e endpoints

Migration nova `0085_company_video_meetings.sql`: `company_meetings`, `meeting_events`, `meeting_tickets`, `meeting_worker` no schema privado; catálogo de permissões e funções específicas. Não modifica migrations anteriores nem dados de recrutamento.

| Endpoint | Função |
| --- | --- |
| `GET/POST /api/company/meetings` | Listar, criar, editar, iniciar, proteger, encerrar, cancelar e arquivar |
| `GET/POST /api/meetings/room` | Contexto público mínimo e autorização transitória de participação |
| `POST /api/meetings/provider/admit` | Admissão/heartbeat do Prosody, assinatura obrigatória |
| `POST /api/internal/meetings/tick` | Recuperação de comandos e eventos; autorização temporária de uso único |
| `POST /api/meetings/events/consume` | Consumir autorização de evento para n8n |
| `POST /internal/meetings` no gateway | Coordenação privada; não é rota pública do aplicativo |

O catálogo público de reunião restrita não divulga seu título/agendamento a quem não tem acesso da equipe. A identidade visual é a mesma projeção pública já publicada pelo editor; nunca usa rascunhos. Retorno do login permite somente o caminho exato da sala, sem query, tokens ou destino externo. Fluxo SSO continua validando domínios e o backend valida novamente a participação.

## n8n

Workflow separado **JobForged Test · Eventos de videochamadas**, ID `nnTepK3Ols3PlkYd`, projeto pessoal existente. Exportação reproduzível em `deploy/jitsi/n8n-test-workflow.json`. Entrada: `POST https://n8n.jobforged.com/webhook/jbfd-test-meeting-events`.

O backend guarda eventos na mesma transação da operação. O worker obtém lease, gera autorização aleatória e persiste só o hash. O webhook recebe apenas essa autorização; consulta o endpoint fixo de consumo, que valida expiração e uso único, recebe IDs/tipo/estado sem nomes, e confirma o ID do evento. O backend só marca entregue se houver consumo e resposta correspondente. Repetições da mesma autorização são recusadas; falhas retornam à fila com atraso exponencial limitado a uma hora. Reiniciar processos não perde a fila. O n8n não é fonte de dados nem requisito para áudio/vídeo.

Este primeiro workflow apenas valida e confirma o recebimento. Novos efeitos externos devem usar `eventId` como chave de idempotência no destino; não adicionar envios ou decisões sobre candidatos implicitamente. As opções de retenção são “Do not save” para sucesso, falha e execução manual; disponibilidade por MCP desativada; timeout de vinte segundos. Conferir essas opções após importar: a interface desta instância não preservou as opções do JSON automaticamente.

## Validação e manutenção

- `npm run check`: lint, TypeScript, build e testes do app. `tests/meetings-model.test.mjs` e `tests/meetings-api.test.mjs` cobrem contrato, permissões, identidade de tickets, assinatura, falhas do provedor e desativação segura por ambiente.
- `scripts/security/test-database.sh`: PostgreSQL descartável com testes reais de isolamento, idempotência, colisão UNIQUE, versão, admissão, revogação de sala, arquivo e recuperação de eventos. Testes do gateway em `services/security-gateway/meetings.test.mjs` verificam fronteira privada, identidade verificada e leases.
- `tests/meetings-control.test.lua`, executado na imagem oficial sem rede: compara revisões inteiras e JSON de ponto flutuante, valida empresa, callback canônico, negativa do backend e encerramento ocorrido durante a admissão. Logs operacionais registram somente decisões e códigos HTTP, sem nomes, salas, IDs ou tokens.
- `tests/visual-meetings`: apresentação isolada em 320/390/768/1280 px e paisagem baixa, temas e teclado simulado. Fixtures não representam resultados de infraestrutura.
- `deploy/jitsi/smoke.mjs`: dois ou três navegadores, mídia sintética sobre transporte real, sem P2P; verifica áudio/vídeo, papéis locais, decodificação remota da tela sintética e encerramento. Usa tickets curtos emitidos pelo aplicativo, fornecidos em memória ao runner exportado ou por stdin ao CLI. Não precisa de segredo de assinatura. Nunca salvar tickets/cookies em arquivo ou linha de comando. Executar de uma rede externa, em sala da equipe; o fluxo de aprovação no lobby é validado separadamente. O teste não captura a área de trabalho do operador e não valida o seletor nativo de tela do sistema operacional.
- `deploy/jitsi/test-control.py --restart`: testa assinatura, replay, timestamp, ordenação e persistência do encerramento após restart do Prosody Test. Recusa restart com conexões ativas/desconhecidas. Não reinicia a VPS compartilhada.
- `create-test-fixture.py`: provisionamento explícito de duas empresas QA privadas e quatro contas comuns em Test, sem e-mail e com transporte cifrado das senhas para a sessão de testes. Não usa dados de clientes; arquivar as reuniões criadas ao concluir.
- `deploy/jitsi/load-network.mjs`: probes de RTP, perdas, RTT, jitter e candidate pair selecionado. Recebe tickets em memória, organizador primeiro. Em carga, `loadMode` usa `testing.noAutoPlayVideo` oficial para reduzir renderização no gerador; os testes verificam aumento de bytes RTP em ambos os sentidos e não equiparam esse modo à experiência visual de doze aparelhos físicos.
- `deploy/jitsi/load-monitor.py --run <qa_run> --seconds 5400`: coleta limitada, sem payloads/segredos. Três amostras seguidas com CPU >90%, memória disponível <900 MB ou falha de saúde encerram somente as salas das empresas sintéticas daquele run. Nunca para containers, proxy, VPS ou Live. Arquivar as reuniões pelo aplicativo ao concluir; o processo termina em até noventa minutos.
- `tests/jitsi_infra_test.py`: contrato de autenticação, egress restrito e merge Compose real, incluindo ausência de portas públicas e SNI de Test. [Roteiro para aparelhos físicos](VIDEO-MEETINGS-MOBILE-QA.md).

Consultar serviços com `docker compose -p jbfd-meet-test --env-file /opt/jbfd/meet-test/.env -f /opt/jbfd/meet-test/docker-compose.yml -f /opt/jbfd/meet-test/test.override.yml ps`. Não imprimir `docker compose config`, ambiente de containers ou arquivos de segredos. Logs limitados por container; não habilitar depuração de tokens. Os logs Web da release oficial redigem parâmetros JWT/token.

Quando TURN estiver instalado, acrescente também o override de TURN ao comando acima. Em manutenção, confira certificado de `turn.test`, restart count do Coturn, permissões dos bind mounts e mídia real com UDP desabilitado. TLS saudável sozinho não comprova um relay funcional. Denials de candidatos que não sejam o JVB permitido podem ocorrer durante a negociação ICE; confirmar o candidate pair selecionado e RTP. Para desativar o relay, em janela sem chamadas, remova apenas a advertisement TURN da configuração protegida de Test, reaplique Prosody e pare somente Coturn pelo Compose completo; preserve o controle JWT e o orçamento de vídeo. Não remova o DNS ou os certificados de outros serviços.

O backup/restauração verificado do banco Test continua obrigatório para migrations. Banco guarda histórico e fila; diretórios privados da stack precisam da política de backup cifrado da VPS. Perda de estado local do Prosody nega acesso até reconciliação autorizada; não abre salas por padrão. Restauração/rotação de segredos exige atualizar ambas as pontas e publicar Test novamente, sem reutilizar chaves de Live.

## Promoção futura, sem executar Live

Digests observados na VPS para a release `stable-11653` validada inicialmente:

| Componente | Digest SHA-256 |
| --- | --- |
| Web | `ee5220e9a1ea780624963c8f885da80701a9144163510921f7dba9bce94daf3f` |
| Prosody | `21479b5e66e270b2598cde2eca4d2db549e877f3cccfcdcdab304137bd8f092e` |
| Jicofo | `dbdf26dcc453542f13ff3a846f1713226c89f4968ad76d10ba15453437509eba` |
| JVB | `93b03c49ac10b26b4260c9eb925d1b8aad240c816460d9822eeb9b3a5d77ebdd` |

Revalidar a disponibilidade e a arquitetura das imagens antes da promoção; não substituir automaticamente a tag por outra release.

`python3 deploy/jitsi/environment-plan.py live` apenas gera a matriz proposta, sem escrita: `jbfd-meet-live`, `/opt/jbfd/meet-live`, `meet.jobforged.com`, rede `jbfd-live-internal`, emissor `jbfd-live` e UDP 20000. A porta, DNS e capacidade precisam de auditoria na janela autorizada; não estão reservados/provisionados por esse comando.

1. Obter aprovação explícita para o SHA saudável de Test e autorização do ambiente protegido `jbfd-live`.
2. Auditar capacidade para as duas stacks e conferir digests das imagens Jitsi efetivamente validadas. Não ampliar plano pago automaticamente.
3. Provisionar separadamente os quatro componentes da mesma versão/digests, redes, volumes, TLS/DNS, porta UDP e segredos novos. Não copiar dados, usuários, `.env`, tokens, volume Prosody ou segredos de Test.
4. Preparar as variáveis `JBFD_MEETINGS_*` do ambiente Live com hostname/alias/emissor próprios e validar o provedor antes de habilitar o módulo. Criar workflow separado `jbfd-live-meeting-events` com retenção mínima; não reaproveitar o webhook de Test.
5. Com backup Live verificado, aplicar exatamente as migrations do SHA aprovado, compatíveis com a imagem anterior. Promover as mesmas imagens app/gateway de Test pelo runbook existente, sem rebuild divergente.
6. Validar perfis, sessão/logout, entrada aprovada, mídia de rede externa, controle global, n8n e recuperação. Registrar os resultados e só então considerar Live habilitado. Nenhuma etapa deste documento constitui autorização de publicação Live.

Referências: [Docker oficial](https://jitsi.github.io/handbook/docs/devops-guide/devops-guide-docker/), [autenticação por token](https://jitsi.github.io/handbook/docs/devops-guide/token-authentication/), [IFrame API](https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-iframe/), [HTTP Prosody](https://prosody.im/doc/developers/http), [configurações n8n](https://docs.n8n.io/workflows/settings/).

### Cota compartilhada e atualização do controle

O limite `MAX_BRIDGE_PARTICIPANTS` do Jicofo é por conferência. O módulo privado Prosody mantém uma reserva global de seis conexões humanas, somando as salas e a sala de espera. A reserva ocorre após a autorização do backend e sem operações assíncronas entre a contagem e a gravação; reentradas da mesma conexão não duplicam a reserva. Saída, desconexão e encerramento liberam a capacidade. O limite não representa homologação para seis vídeos HD: os ensaios usam mídia sintética 360p/15 fps e LastN 4.

Alterações do Lua instalado pelo `configure-test.py` exigem ausência de reuniões abertas e de conexões nativas. O instalador recarrega somente o Prosody de Test, pois mudar o arquivo montado não provoca recarga automática pelo Compose. Executar fora de qualquer ensaio ou chamada; manter o override TURN existente.

## Experiência imersiva e fluxo do organizador

A criação imediata e a ação Iniciar abrem a própria rota de reunião com uma intenção `join=1`. Esse parâmetro não concede acesso: a consulta de contexto deve reconhecer a sessão nativa, a empresa e `meetings.manage` antes da entrada automática. A migration 0088 corrige a preparação dos claims nessa consulta; a emissão de JWT e a admissão continuam sendo verificadas no servidor. Convidados mantêm nome, solicitação e aprovação pelo moderador.

A página principal lista somente Em andamento; Agendadas e preparadas e Histórico ficam separados. O histórico autorizado inclui os 200 encerramentos mais recentes, arquivados ou não. Nenhum registro antigo é apagado por esse limite de visualização. Identificadores públicos continuam sendo salas aleatórias independentes dos títulos e slugs empresariais, com UUID interno, idempotência e locks existentes.

A IFrame API é criada uma vez por ticket, sem remontagem por atualização de título/status. Pré-entrada nativa duplicada foi removida. O Jitsi solicita mídia ao entrar, usa as permissões e preferências válidas da sua própria origem e trata dispositivos pelos eventos oficiais; a página central não abre uma segunda captura. Erros de câmera/microfone são apresentados sem detalhes privados. Encerrar ou sair descarta a API e suas mídias.

O evento oficial de knock mantém a notificação visual/aprovação nativa e dispara uma vez por ID o som de atenção compartilhado `warning`. A configuração desabilita somente `KNOCKING_PARTICIPANT_SOUND`. A preferência de áudio do produto e as regras de autoplay do navegador são respeitadas. Não há som novo nem armazenamento de participantes.

`branding-policy.json` é compartilhado pelo frontend e `branding-test.py`. Este instala os hooks oficiais custom-config/custom-interface_config/custom-meet, logo, favicons, metadados SSI e JSON de branding persistentes em config/web, lendo cores da folha compartilhada do Design System. Não altera bundles, traduções, licenças ou NOTICE. Verifica Test e ausência de reuniões/conexões e recria apenas o web, preservando TURN e demais serviços. Executar de checkout imutável aprovado com public/brand/jobforged-symbol.svg, public/favicon.ico, public/favicon-96x96.png e app/components/ui/ui.css. A promoção Live precisa de adaptação/provisionamento separado autorizado; o instalador não aceita Live.
