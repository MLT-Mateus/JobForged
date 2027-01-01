# Acesso entre o portal e o painel central

Os domínios verificados e o endereço central de cada ambiente usam um fluxo fechado de passagem de sessão entre os próprios BFFs da JobForged. Não se compartilha um cookie de domínio amplo. O navegador recebe um cookie opaco, HttpOnly, Secure, SameSite=Lax e com prefixo `__Host-`, diferente em cada origem. JWTs, refresh tokens e senhas não são colocados em URLs, localStorage ou respostas para JavaScript.

O desenho segue as recomendações pertinentes de [proteção de redirecionamentos, state e PKCE do RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) e de [gestão de sessão da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). Este é um fluxo interno entre origens verificadas, não um servidor OAuth público nem um cadastro de clientes externos.

## Fluxo

1. O destino cria state, verificador PKCE S256 e um identificador de cookie novo. Guarda esses valores cifrados em cookie HttpOnly de cinco minutos, vinculado à origem.
2. O navegador abre a origem em que já existe login. O servidor verifica a sessão nativa e o domínio de destino antes de emitir um código aleatório. O banco guarda somente o hash do código, junto a origem, destino, desafio e hash do cookie do destino.
3. O callback exige o cookie iniciado naquele navegador, state, emissor e origens ainda verificadas. Consome o código de maneira atômica, em até 60 segundos, com o verificador correto. Um código consumido não pode ser usado novamente. Os redirecionamentos usam no-store e no-referrer e removem o código antes de abrir a página de uso.
4. A identidade é novamente validada e o perfil é lido no servidor. Equipe segue para `/app/home`, plataforma para `/backoffice`, candidato para `/candidato` ou para a conta do portal solicitado. Retornos ao portal aceitam somente caminhos locais da empresa e da vaga.

No primeiro acesso a outro domínio, clicar em Entrar recupera a sessão central por esse fluxo. Se ainda não houver sessão, a pessoa retorna ao login normal, sem ciclo de redirecionamentos. O painel empresarial usa a mesma passagem quando aberto a partir do domínio próprio. Candidatos também têm o atalho Meu espaço na JobForged. A tela central de login reconhece sessões existentes.

O callback preserva uma sessão válida da mesma pessoa no destino, inclusive sua verificação de MFA. Se as contas forem diferentes, nenhuma é substituída: uma tela explica a situação e permite continuar com a conta atual. Não se revogam contas externas ou conexões do Codex/GitHub.

## Renovação e revogação

Credenciais do provedor ficam cifradas com AES-256-GCM, chave exclusiva do servidor e contexto que inclui ambiente/origem central e ID da sessão. O banco mantém capacidades com hashes e audiências por origem. Somente a aplicação, pela rede privada e gateway autorizado, pode consultar o coordenador; não há RPC público ou leitura direta das tabelas.

Um lease transacional de 20 segundos e controle de versão serializam a rotação do refresh token entre processos e domínios. MFA usa o mesmo lease para não perder uma atualização de credenciais. O novo JWT mantém as verificações nativas de pessoa, empresa, revogação, duração e MFA. A funcionalidade não promove candidatos a membros nem dispensa o segundo fator do BackOffice.

Falha temporária de consulta mantém os cookies e responde indisponibilidade. Expiração real, suspensão ou revogação continuam impedindo acesso. Sair revoga, em uma transação, todas as sessões nativas existentes e grupos de acesso da mesma conta neste ambiente. Isso inclui logins independentes da mesma pessoa em outros portais. O gateway e os RPCs negam imediatamente JWTs revogados; uma falha do provedor não desfaz essa autoridade. Outras pessoas e o outro ambiente permanecem independentes. Senha, recuperação e alteração de identidade mantêm os controles existentes de revogação.

## Infraestrutura e publicação

Migration aditiva e imutável `0082_browser_session_handoffs.sql`. Tabelas em app_private, RLS habilitado e permissões revogadas para público, anon, authenticated e service_role. O gateway recebe somente execução do contrato controlado. Nenhum documento de empresa, domínio, conta ou dado de negócio é reescrito.

O deploy de Test provisiona `AUTH_SESSION_ENCRYPTION_KEY` apenas em `/opt/jbfd/test/.env`, com permissão 600, após o gate de backup/migrations. O valor é gerado na VPS, nunca impresso, e é preservado nos próximos deploys. Duplicação ou formato inválido bloqueiam a configuração. A imagem recebe a chave pelo env_file já existente. A chave deve integrar o procedimento privado de recuperação da infraestrutura; uma troca deliberada exige nova autenticação das sessões cifradas anteriores.

Test e Live não compartilham chave, banco ou códigos. O provisionador só aceita o arquivo e a identidade de Test. Sem chave válida, o login existente continua disponível e a passagem de sessão fica indisponível. Live só recebe qualquer mudança após promoção explicitamente autorizada, com o mesmo SHA aceito e provisionamento próprio.

As validações incluem testes do BFF, banco descartável, gateway e GoTrue reais isolados, concorrência entre duas réplicas e navegação com cookies em origens HTTPS sintéticas. Nenhuma credencial de cliente é utilizada nesses testes.

## Saída global, validade e abas abertas

A migration aditiva `0083_global_logout_lifecycle.sql` mantém recibos privados de conclusão por até 24 horas, vinculados à origem, pessoa e hash da credencial. A interface guarda somente um identificador aleatório de solicitação e a identidade esperada em sessionStorage; nenhum token é exposto. Uma resposta perdida pode ser repetida sem revogar um login novo. Se a conta mudou, é exigida nova leitura da página antes de continuar. Cookies são apagados após confirmação da revogação; indisponibilidade não é tratada como saída concluída.

`GET /api/auth/session/status` consulta apenas a validade: não consulta refresh tokens, não gira credenciais e não atualiza os prazos. O contrato conserva o limite absoluto nativo de 30 dias, inatividade de 24 horas, `not_after`, situação da pessoa e revogações. Os polls de alertas e acompanhamento de exclusões usam `x-jf-session-mode: passive`: acesso vencido não é renovado nem revoga uma família ainda válida por causa de uma consulta automática. Uma leitura explícita da identidade continua podendo renovar um acesso válido, como antes. Sessões legadas são convertidas ao coordenador na leitura completa de sessão.

O ciclo compartilhado de frontend deduplica leituras, verifica presença a cada 15 segundos em abas visíveis e valida ao retornar à aba, recuperar a conexão ou restaurar uma página. Não há dependência de cookies de terceiros, iframes ou permissões de armazenamento entre sites. O servidor nega o acesso imediatamente após a transação; a tela remota conectada percebe a mudança na próxima checagem (até 15 segundos, mais latência). Abas ocultas são verificadas ao retornar. Um navegador fechado ou sem rede não pode receber notificações instantâneas.

Antes de um snapshot de navegação e durante indisponibilidade, os componentes privados ficam ocultos e sem interação; formulários são preservados apenas enquanto a validade está incerta. Logout/expiração confirmados desmontam conta, currículo, candidatura e conteúdo dos painéis, descartando os dados antigos. Uma saída pendente é repetida ao reconectar, inclusive após recarregar a página. O BackOffice continua exigindo o perfil da plataforma e MFA nos contratos protegidos.

Os estados reutilizam `WorkspaceState`, `ActionButton`, `WidgetDialog` e os tokens compartilhados. `WidgetDialog.sessionPrivate` e a marca `data-session-private` centralizam o bloqueio de privacidade; prévias demonstrativas não consultam nem alteram uma sessão real.

Validação: BFF compilado (origens, revogação independente, reenvio e conta diferente), PostgreSQL descartável (prazos, grants, revogação e concorrência de refresh), dois gateways com GoTrue real isolado, HTTPS com três origens e controles React reais em 390/1280 px (`tests/visual-portal/session-lifecycle.mjs`).
