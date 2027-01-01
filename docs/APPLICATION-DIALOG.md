# Candidatura responsiva

`ApplicationDialog` é a apresentação compartilhada por `ApplicationAction`, `ApplicationPreview` e Widgets do Design System. Currículo e consentimento ficam na área rolável; cancelar/enviar, entrada e acompanhamento ficam no rodapé do `WidgetDialog`. O diálogo usa a área visível e a escala da prévia, inclusive quando o teclado afeta apenas a janela externa.

O seletor mostra o nome e o estado do currículo salvo. Em altura reduzida, o cartão de arquivo é compacto e nomes longos usam elipse com o texto completo preservado no título/acessibilidade; sem teclado, a quebra normal retorna. Foco no input de arquivo revela o cartão e seu acionador. Controles e botões seguem os tokens compartilhados e alvos mínimos de 44 px.

Qualquer nova seleção de arquivo, inclusive inválida, desmarca o consentimento. Tipo/tamanho são validados pelo componente e o servidor mantém as validações existentes de PDF, tamanho, versão e sessão. Uploads salvam o currículo na conta, mas não enviam a candidatura. Um upload com erro bloqueia o envio até selecionar novamente ou recarregar o currículo. O texto explica o compartilhamento com a empresa; o consentimento começa desmarcado e o botão depende dos requisitos da vaga.

Durante uma gravação, ações concorrentes são bloqueadas e o fechamento fica explicitamente desabilitado, inclusive Escape/backdrop. Consultas antigas são canceladas ao fechar/recarregar; o mutex de gravação evita envios concorrentes no cliente. Proteções de sessão e autorização do servidor permanecem. Uma nova tentativa após falha transitória preserva o consentimento quando o currículo não mudou.

A confirmação exige que a resposta contenha a candidatura da vaga atual. Resposta sem esse registro exibe erro e opção para conferir a lista, sem afirmar sucesso. Depois da confirmação, Ver candidaturas abre a aba Candidaturas, em vez de Perfil. Estado/etapa vêm da resposta existente, sem valores inventados.

A prévia mostra explicitamente a simulação de uma conta candidata. Permite selecionar PDF local, confirmar consentimento e simular confirmação com os mesmos componentes; não realiza upload nem candidatura. Não cria sessão ou usuário.

## Verificação

`candidate-server.mjs` + `application-keyboard.mjs`: dez combinações de largura/tema, incluindo paisagem, mais currículo opcional e confirmação ambígua. Arquivos inválidos/acima de 5 MB, falha de upload, reenvio, nomes longos, troca de currículo, consentimento, gravação em andamento, tentativa duplicada, confirmação e acesso à aba correta.

`parity-server.mjs` + `application-preview.mjs`: oito combinações de tela externa, largura da prévia e tema; arquivo/consentimento/ações dentro da área visível com teclado externo simulado, sem POST de arquivos/candidaturas. As jornadas existentes de cadastro, candidatura, sessão e senha continuam como regressão. As simulações não substituem teste físico em iOS/Android.

Sem mudanças de schema, migrations, DNS ou Live. A publicação segue PR/CI/backup/deploy de develop para Test.
