# Recuperação de senha JobForged

## Fluxo implementado

1. A tela `/recuperar-senha` envia o endereço à rota same-origin `/api/auth/recover`.
2. O servidor usa somente a chave pública da Supabase e chama `auth/v1/recover`, com redirect fixo para o domínio do ambiente. A resposta é neutra para não revelar se a conta existe; o Supabase aplica seus limites de envio.
3. O Supabase Auth envia o modelo `password-recovery` por SMTP. O modelo é servido pelo próprio app em `/api/auth/email-templates/password-recovery`, usa tema claro e as fontes Montserrat (títulos) e Open Sans (texto), com fallback seguro.
4. O link contém o hash de uso único. A página não valida nem consome o hash ao carregar e exibe diretamente o formulário de nova senha. Isso impede que pré-visualizadores e scanners de e-mail consumam o link antes da ação do usuário.
5. Ao enviar a senha, o servidor valida o hash no Supabase Auth e registra uma autorização de recuperação vinculada à identidade e à sessão retornadas pelo provedor. Um link novo sempre tem prioridade sobre sessões abertas no navegador.
6. Para o BackOffice, o envio de um link novo permite redefinir a senha sem o TOTP antigo. O gateway aceita somente do backend uma operação de senha, vinculada ao usuário e à sessão de recuperação. A autorização vale uma vez e exige que a política de MFA administrativo esteja ativa.
7. Nas demais contas, um autenticador cadastrado continua sendo confirmado durante a recuperação. Dois cookies HttpOnly permitem continuar após um código incorreto ou recarregamento. A credencial temporária expira no navegador em até dez minutos e fica separada da sessão normal de login.
8. No BackOffice, uma função com permissões limitadas grava a senha em bcrypt, invalida sessões anteriores e registra a recuperação na auditoria na mesma transação. Nas demais contas, o servidor solicita a revogação global após a atualização no Auth. O fluxo do BackOffice oferece um atalho para entrar novamente e abrir Segurança com a nova senha.

O teste de aceitação do CI usa uma conta administrativa sintética, o gateway e o Supabase Auth. Ele confirma a gravação via link de recuperação, a rejeição da senha anterior, o bloqueio de um cadastro não autorizado e o acesso aos dados depois do MFA no novo login.

No BackOffice, a sessão de senha de um administrador abre o menu e a confirmação de segurança dentro do próprio painel. A página só monta os módulos, filtros e ações após conferir uma verificação recente. O Supabase continua aplicando as autorizações das operações. Para substituir um autenticador perdido, o operador deve seguir a recuperação administrativa auditada. O QR do novo fator é gerado na tela de Segurança após a autorização da sessão.

Nenhuma `SERVICE_ROLE_KEY`/`SUPABASE_SECRET_KEY` é adicionada ao app. A recuperação usa o fluxo público do Auth e credenciais do usuário, preservando as políticas de segurança aprovadas.

## Configuração SMTP Brevo em Test

A API key já usada pelo app não autentica o relay SMTP. A Brevo exige o login SMTP da conta e uma **SMTP key** separada. A documentação oficial confirma essa separação: [SMTP relay da Brevo](https://developers.brevo.com/docs/smtp-integration).

O secret `BREVO_SMTP_KEY` já deve estar no Environment `jbfd-test`. Adicione também `BREVO_SMTP_USER` com o **Login SMTP** exibido em Brevo → SMTP & API → SMTP. Não use o e-mail da conta Brevo por suposição: use o identificador apresentado como Login SMTP. Os dois valores ficam no GitHub Environment, nunca no chat.

Depois que o gateway root-owned de Test estiver atualizado, o workflow existente de deploy em `develop` encaminha os secrets por SSH protegido, grava apenas a configuração SMTP no `.env` root-only `/opt/jbfd/supabase/.env`, valida o Compose sem exibir a configuração e recria somente o serviço `auth`. Se os dois secrets ainda não existirem ou o gateway não suportar o protocolo SMTP, a etapa é adiada sem alterar o Supabase. Se a configuração já estiver igual, o Auth não é reiniciado.

Os valores aplicados no `.env` são:

```dotenv
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<login SMTP da Brevo>
SMTP_PASS=<SMTP key da Brevo>
SMTP_ADMIN_EMAIL=suporte@jobforged.com
SMTP_SENDER_NAME=JobForged
```

O `docker-compose.override.yml` deste repositório aponta `GOTRUE_MAILER_TEMPLATES_RECOVERY` para o modelo do domínio Test e define o assunto aprovado. O helper grava essa configuração em `/opt/jbfd/supabase/docker-compose.jbfd-email-template.override.yml`, sem substituir o override de rotas da stack; valida o Compose com `config --quiet` e recria apenas o serviço `auth` do stack Test. A lista `GOTRUE_URI_ALLOW_LIST` já deve aceitar o domínio Test; o `GOTRUE_SITE_URL` confirmado é `https://test.jobforged.com`. Não imprima `.env` nem a saída completa de `docker compose config`.

O remetente deve continuar `suporte@jobforged.com`, já verificado na Brevo. Test e Live podem usar a mesma conta SMTP, desde que os valores sejam cadastrados separadamente em cada GitHub Environment e provisionados independentemente em cada Supabase. Nunca copie `.env` entre ambientes. Live não é configurado por este workflow e só deve ser habilitado após aprovação de Test.

## Live

O override versionado do Live aponta para `https://jobforged.com/api/auth/email-templates/password-recovery`. Após a validação em Test e a aprovação de Live, o workflow protegido transmite `BREVO_SMTP_USER` e `BREVO_SMTP_KEY` ao gateway seguro. Ele grava SMTP somente em `/opt/jbfd/supabase-live/.env`, valida o Compose sem imprimir valores e recria somente o serviço `auth` Live se a configuração mudar. As credenciais devem estar cadastradas separadamente no Environment `jbfd-live`; nunca copie o `.env` de Test.
