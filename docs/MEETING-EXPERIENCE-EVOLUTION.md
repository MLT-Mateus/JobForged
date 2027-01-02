# Evolução da experiência de videochamadas

## Diagnóstico e estratégia

Integração por `JitsiMeetExternalAPI`, sem React SDK, fork ou lib-jitsi-meet direta. O aplicativo controla gestão, autorização, identidade publicada e entrada; o iframe de `meet.test.jobforged.com` renderiza lobby, mídia, chat, seleção de dispositivos, compartilhamento, layout, moderação e saída. A stack própria de Test usa Web/Prosody/Jicofo/JVB `stable-11653`, TURN/TLS e o módulo privado de controle já existentes. O instalador verifica as quatro referências de imagem na instalação antes de mudar os hooks; não substitui versões do Jitsi.

O código dessa release foi conferido no commit upstream `cdc7bb725d642d5a820887cc5e9b211577ceffe7`. O bundle público instalado contém o suporte a `customIcons`, `brandedIconsPending` e `brandingDataUrl`. Não se presumiu compatibilidade a partir da documentação mais recente.

O aceite nativo posterior confirmou uma precedência adicional: `startAudioMuted: 0` e `startVideoMuted: 0` significam limite de entrada silenciada, não desativação. O organizador entrava ativo, mas o segundo participante recebia política de mute de áudio/vídeo após a aprovação no lobby. O `lib-jitsi-meet` instalado reconhece ambos os limites em `-1` como desativados; essa é a configuração compartilhada pelo app e Web. Não se usam comandos de alternância/unmute para compensar o limite, e decisões explícitas do usuário/moderador continuam preservadas. O evento nativo recuperável `membersOnly` durante espera deixa de produzir aviso de conexão interrompida; erros reais continuam visíveis.

Problemas identificados: estado inicial de mídia dependia das preferências salvas; configurações globais `false` podem perder para essas preferências, enquanto os parâmetros da IFrame API precedem as preferências nessa release. Cabeçalho e faixa de saída externos reservavam espaço durante a chamada. Criação imediata/Iniciar usavam `location.assign`. Os convites usavam `location.origin`; o proxy de domínios bloqueava a rota de reunião e o SSO descartava seu caminho no host próprio. O branding nativo era global, com três cores e marca fixa; a flag de watermark desabilitada também escondia a logo dinâmica.

Estratégia: manter a IFrame API, usar branding/ícones oficiais, acrescentar um stylesheet isolado pelo SSI `plugin.head.html` da release instalada e ampliar os controles existentes de domínio/SSO. Nenhuma manipulação do DOM interno do iframe. Nenhuma implementação paralela de WebRTC, temas, autenticação ou validação DNS.

## Mídia e ciclo de vida

`branding-policy.json` é compartilhado pelo instalador e pela IFrame API: `startWithAudioMuted`, `startWithVideoMuted`, `startSilent`, `startAudioOnly` e `startLowBandwidthMode` falsos; limites de entrada silenciada zero; prejoin nativo continua desabilitado. Não há comando toggle/unmute após a entrada. Mute manual e intervenções do moderador permanecem sob controle nativo. O observador oficial distingue câmera/microfone e prompt inicial, reset, recusa, SO e política; ausência de resposta não é declarada recusa. Erros de câmera e microfone são preservados separadamente. A aplicação não faz uma segunda captura nem depende da Permissions API do host.

O iframe delega explicitamente câmera, microfone, tela, autoplay, fullscreen e clipboard para o host de conferência validado. Não força fullscreen. A recuperação explícita consulta os estados efetivos pela API, com fallback nos eventos de mute e espera limitada, para preservar dispositivos silenciados pelo usuário ou moderador ao recriar o iframe. Uma entrada nova intencional começa com a política padrão de mídia ativa. O ingresso depende de ticket curto, de uso único, com empresa, revisão e papel definidos no servidor, mais admissão e heartbeat existentes. Sair/desmontar descarta a API; encerrar continua distinto de sair, com moderação nativa e encerramento pelo painel. O controle Prosody já distingue `endConference` de sala vazia e preserva a negativa de reentrada.

Criar/agendar/listar não captura mídia. Na criação imediata, a escolha visível **Criar e entrar em uma nova aba** pode ser desmarcada; agendamento não abre chamada. O conteúdo ocupa o visualViewport inteiro durante a chamada. Avisos de falha são temporários, roláveis e dispensáveis; não substituem a barra funcional nativa.

## Abas e autenticação

O gesto abre `/reuniao/preparar#<UUID>` com `noopener,noreferrer`. Um BroadcastChannel efêmero transmite apenas o identificador público depois que a operação original retorna; a aba nova não cria registros nem participa antes disso. O bloqueio ou falta de suporte sempre deixa **Abrir reunião** no resultado da página original. Falha aparece nas duas superfícies; timeout orienta consultar o resultado, sem repetir a criação. Locks de UI, mesma chave de idempotência e transações existentes continuam impedindo duplicidade.

`/api/meetings/launch` resolve o destino no servidor. Quando necessário, passa pelo SSO existente com origem aprovada, código curto, PKCE, nonce e uso único. Só um moderador confirmado pode usar a intenção `join=1` para entrada direta. Ela não concede autorização a convidados. Cookies não são presumidos compartilhados. Não há JWT ou token duradouro em convite, fragmento ou BroadcastChannel.

## Empresa e domínios

Identidade vem da empresa organizadora resolvida pelo registro da reunião, inclusive para convidados e titulares externos. Usa a configuração **publicada** existente; rascunhos não são expostos. Sem configuração pública, usa os padrões da JobForged com o nome da empresa. A logo é servida pelo leitor existente de assets validados; ausência, erro de leitura ou hash inválido resultam na marca padrão. Título da aba e favicon usam a identidade já disponível. O iframe conserva endereços técnicos de Test; eles não são apresentados como marca da empresa.

Migração imutável `0089_meeting_public_domains.sql` acrescenta o hostname ativo às projeções existentes, sem modificar reunião, sala, namespace ou estado. Reutiliza `resolve_company_domain`; exige empresa ativa, portal público, vínculo ativo e correspondência com o slug correto. Um host de outra empresa não recebe contexto nem ticket da reunião.

Antes de preferir o domínio nos links novos, o servidor verifica TLS e o protocolo/slug de `/api/meetings/domain-ready` no ingresso já definido pelo serviço de domínios. A conexão é fixada nesse IP, usa SNI/certificado para o hostname autorizado, rejeita redirecionamentos, limita resposta e tempo, e agrupa verificações por 30 segundos. Não resolve endereços arbitrários nem segue DNS rebind para redes internas. Esse diagnóstico não altera ou desativa domínios, não cria cron e não invalida links antigos.

Se o host não estiver elegível/operacional, usa `APP_PUBLIC_URL`. O identificador `jf<64 hex>` permanece igual nas URLs nativa e própria; todas usam o mesmo host Jitsi fixo por ambiente, JWT `sub`, sala, backend, revisão, lobby e estado. O endereço nativo alternativo aparece nos detalhes. Falha de DNS/TLS no host próprio não pode ser redirecionada pela aplicação: nesse caso, usar o link nativo.

## Design System, ícones e manutenção

`MeetingIcons.ts` centraliza o mapeamento Lucide; o único desenho adicional é supressão de ruído desligada, com waveform riscada, viewBox 24 e espessura 2. Ícones de microfone/câmera desligados têm formas próprias. Nomes acessíveis, tooltips, estados e autorização são os controles nativos, sem substituição por botões customizados sobrepostos. Recursos desabilitados (gravação, IA, streaming, whiteboard, provedores externos) não são habilitados para personalização; suas marcas/ícones proprietários não são substituídos por equivalentes incorretos.

`generate-meeting-tokens.mjs` gera o mapa SVG, tokens e CSS a partir da biblioteca central, `ui.css` e da fonte Inter já instalada. O build Node e o build de referência executam o gerador. Licenças ISC/Lucide e OFL/Inter são distribuídas; licenças e NOTICE upstream permanecem intactos. O Design System demonstra os controles pelo mesmo mapa em Widgets. `meeting-branding.ts` aplica a paleta escura publicada, ajusta contraste, preserva semântica destrutiva, e usa os arredondamentos aprovados. O stylesheet nativo limita-se à tipografia base, arredondamentos de campos e áreas seguras; é carregado pelo ponto de extensão `plugin.head.html`, preservando seu conteúdo original.

O instalador de Test é idempotente, recusa hooks não gerenciados/release inesperada, exige ausência de salas abertas/conexões e recria somente Web. Mantém o override TURN. Salva os hooks anteriores e os restaura se a recriação/verificação falhar. O deploy habitual chama o instalador apenas em Test; não há mudança automática de Live. Uma futura promoção precisa de instalador/configuração próprios de Live e aprovação, sem copiar segredos, dados ou domínios de Test.

Ao atualizar Jitsi: conferir versão efetiva, whitelist da IFrame API, precedência de mídia, protocolo de branding, nomes de ícones, tokens/shape, SSI e seletores mínimos do CSS. Rodar o gerador e a matriz visual; confirmar mídia/lobby/moderação com dois participantes antes de ampliar a release. Não reaplicar automaticamente esta personalização a outra versão.

## Validação e limites de aceite

Testes automatizados cobrem autorização/host cruzado antes da emissão, composição de links nativos, protocolo TLS/slug, CORS limitado, branding SVG, ausência de credenciais no branding, papel de moderador, idempotência e ciclo de vida já existente. A matriz de UI cobre 320/390/768/1280/844×390, claro/escuro, teclado simulado, nova aba independente sem opener, estado da página original e sala imersiva sem faixas. As chamadas de mídia nesses testes são simuladas.

Para aceite nativo, criar uma reunião sintética por organizador autorizado e manter dois participantes simultâneos: um na URL nativa e outro na própria. Confirmar mesmo room/JWT sub e presença, aprovação/negação, chat nos dois sentidos e RTP crescente de áudio/vídeo. Alternar mute manual e verificar ausência de reativação por foco/polling. Testar primeira permissão, recusa separada de câmera/microfone, dispositivo ausente/ocupado, revogação, saída e encerramento global. Repetir no Android/Chrome e iPhone/Safari físicos. Não marcar essas condições como aprovadas apenas por viewport móvel ou mídia sintética. O relatório operacional registra o que foi efetivamente demonstrado e as pendências.

Referências: [configuração da release](https://github.com/jitsi/jitsi-meet/blob/cdc7bb725d642d5a820887cc5e9b211577ceffe7/config.js), [IFrame API](https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-iframe/), [React SDK](https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-react-sdk/), [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [mesma origem](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy), [window.open](https://developer.mozilla.org/en-US/docs/Web/API/Window/open).
