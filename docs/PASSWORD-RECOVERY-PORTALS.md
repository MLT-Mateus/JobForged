# Recuperação e alteração de senha nos portais

O pedido de recuperação conserva a empresa e a origem verificada. No domínio próprio, a resolução do Host prevalece sobre qualquer slug enviado pelo navegador. No endereço central, o slug precisa corresponder a uma página publicada; uma origem de retorno só é aceita se resolver para essa mesma empresa. Esses dados são apresentação e navegação, sem conceder acesso a contas ou empresas.

O e-mail de segurança conserva o remetente oficial e o template do Design System. Seu botão permanece no endereço central do ambiente e transporta o contexto solicitado por `RedirectTo`, codificado por `urlquery`. A página valida novamente ambiente, caminho, empresa e domínio antes de usar esse contexto. O contexto atual prevalece sobre a empresa de cadastro antiga presente no metadata do candidato. Links anteriores continuam usando o parâmetro `empresa` como alternativa. A variável é documentada pelo [Supabase](https://supabase.com/docs/guides/auth/auth-email-templates).

Os endereços `/recuperar-senha` e `/redefinir-senha` podem ser abertos no domínio verificado da empresa. Ambos usam `CandidateBrand`/`AuthShell`, o mesmo portal publicado, logotipo, cores, tipografia, tema e componentes compartilhados. Atualizar a página, informar um código incorreto, continuar com cookies de recuperação ou solicitar um novo link preserva a empresa e a origem. A remoção dos dados sensíveis da URL mantém somente esse contexto público e o tipo de recuperação. As páginas usam `private, no-store` e `no-referrer`.

A leitura de um link não consome a credencial. A validação acontece no POST explícito, com origem conferida, uso único e prazos nativos. MFA comum continua obrigatório quando cadastrado. A recuperação especial do BackOffice conserva seu contrato privado de verificação da caixa postal e o retorno à tela de Segurança após novo login; ela não autoriza substituição de autenticador.

## Revogação

A migration aditiva `0084_password_change_session_revocation.sql` executa a revogação na mesma transação que modifica `auth.users.encrypted_password`. Ela cobre recuperação, alteração autenticada e a recuperação administrativa existente. Uma gravação que falhar ou sofrer rollback também desfaz a revogação. Atualizar o mesmo hash ou apenas outros dados da pessoa não encerra a sessão.

São revogadas todas as sessões nativas existentes da identidade alterada. Grupos opacos de acesso, capacidades por origem, passagens pendentes e intenções de recuperação dessa identidade são removidos. Um JWT antigo, inclusive o da sessão que alterou a senha, deixa de ser aceito pelo gateway e pelos contratos de dados. Renovar um token antigo não contorna essa decisão. Entrar com a nova senha cria uma sessão nova, sujeita às permissões e ao MFA habituais.

A chamada posterior de logout ao provedor é apenas complementar. Sua falha não reabre acessos. A conclusão notifica o ciclo compartilhado de sessão para ocultar e descartar dados antigos; outras origens usam a checagem de validade existente. Recuperar uma conta não apaga o cookie compartilhado de outra pessoa que esteja conectada no mesmo navegador. Cookies nativos legados são conferidos pela leitura normal da sessão.

## Validação e publicação

- BFF compilado: domínio próprio, central com slug, contexto em e-mail, retorno validado, rejeição de origem indevida, página inexistente e preservação de outra conta conectada.
- PostgreSQL descartável: múltiplas sessões e origens, capacidades e intenções removidas, outra identidade preservada, hash inalterado, rollback atômico e permissões do trigger.
- GoTrue e dois gateways reais isolados: recuperação, troca autenticada, revogação do acesso atual e dos pares, refresh antigo negado, senha nova funcional e contexto de retorno preservado.
- Controles React reais: recuperação, MFA incorreto e nova tentativa, recarga, link expirado, alteração no portal e limpeza em outro navegador, em 390/1280 px e temas claro/escuro.
- Depois do deploy: formulários publicados nos três domínios e no endereço central com slug, com navegação e identidade verificadas sem enviar e-mail real.

Test é publicado pelo fluxo de PR, cinco checks, imagem imutável, backup verificado e gate de migrations. Live permanece separado e depende de promoção autorizada. Nenhuma senha, token ou valor de ambiente é incluído nas evidências.
