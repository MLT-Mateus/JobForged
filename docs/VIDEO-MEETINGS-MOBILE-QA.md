# Roteiro de homologação no celular — somente Test

Use [Videochamadas em Test](https://test.jobforged.com/app/videochamadas). Separe 20–30 minutos, um celular e um computador de apoio. Use pessoas e nomes de teste, sem currículo ou dados reais de candidatos. Este roteiro não exige instalar o aplicativo Jitsi nem mudar configurações de Live.

## Preparação

1. No computador, entre em Test com um titular ou administrador com permissão de gerenciar videochamadas.
2. Crie uma reunião com acesso **Pessoas com o link, após aprovação**, inicie e copie o link gerado pelo aplicativo. Compartilhe apenas o link `/reuniao/jf…`, sem parâmetros JWT.
3. Abra o link no navegador do celular: Chrome no Android e Safari no iPhone. Evite o navegador embutido do WhatsApp/Instagram; use Abrir no navegador.
4. Mantenha os aparelhos afastados ou use fones para evitar eco. Não use dados móveis com franquia limitada sem conferir seu plano.
5. Anote modelo, sistema, navegador/versão, rede, horário e empresa usada no teste. Nunca envie senha, cookie, token ou logs completos do navegador.

## Entrada, aprovação e identidade

| Passo | Resultado esperado |
| --- | --- |
| Abrir no celular antes de o organizador entrar | Identidade publicada da empresa e orientação para aguardar; convidado não cria a sala |
| Criar uma reunião imediata ou selecionar Iniciar no computador | Organizador segue diretamente à sala, sem solicitar aprovação ou passar por outra pré-entrada; navegador solicita mídia quando necessário e os controles permitem ajustá-la |
| No celular, informar nome e continuar | Teclado não encobre o campo nem impede rolar até o botão |
| Permitir câmera e microfone, solicitar entrada | Celular permanece na sala de espera até aprovação |
| No computador, selecionar Aceitar | Celular entra como participante; não recebe controles de moderação |
| Conferir a entrada e o cabeçalho da chamada | Entrada identifica a empresa; chamada apresenta JobForged e retorno Meu painel correspondente à conta autenticada |

Repita a entrada uma vez com as permissões de câmera/microfone negadas. Confira se a mensagem permite entender a causa e se é possível sair. Depois autorize **somente este site** pelas permissões do navegador e tente novamente. A forma de abrir essa configuração varia por aparelho; não altere as permissões de outros sites.

Durante outra chamada, revogue a câmera nas permissões de `meet.test.jobforged.com`. Confira a orientação exibida e restaure a permissão para esse site. Se o sistema operacional bloquear o navegador, a orientação deve indicar os ajustes de privacidade do sistema. A autorização não é permanente nem copiada de outra origem.

Se o vídeo não retornar após restaurar a permissão, use **Reconectar dispositivos**. A entrada é renovada e os dispositivos são inicializados novamente. No celular convidado, confirme uma nova solicitação de aprovação no computador; a recuperação não dispensa o controle de acesso. Verifique vídeo real no outro aparelho.

Se o navegador redefinir a permissão para **solicitar novamente**, a chamada pode continuar usando a mídia atual. A orientação deve distinguir esse estado de um acesso bloqueado. Confirme a mídia no outro aparelho e use **Entendi** para dispensar a orientação; reconecte somente se necessário. Uma nova captura poderá exigir outra autorização do navegador.

## Áudio, vídeo e usabilidade

1. Cada pessoa fala uma frase diferente. Confirme compreensão nos dois sentidos e ausência de cortes persistentes.
2. Ative/desative microfone e câmera; confirme o resultado no outro aparelho. Troque entre câmera frontal/traseira se a opção estiver disponível.
3. Alterne retrato e paisagem. Confira câmera, microfone, participantes, chat e Sair, sem controles cobertos e sem rolagem horizontal da página.
4. Abra o chat e digite com o teclado aberto; envie uma mensagem sem dados pessoais. Feche o teclado e confira acesso aos controles.
5. No computador, compartilhe uma janela com uma frase de teste. Confira a leitura no celular e o retorno ao vídeo após parar. Compartilhar a própria tela a partir do celular depende do navegador/sistema; registre se a opção existe, sem considerar ausência dessa função uma aprovação de captura móvel.
6. Se houver mais participantes, confira a lista completa e a troca de orador/fixação. O orçamento de vídeo encaminha até quatro fontes remotas por receptor; áudio e presença dos demais continuam disponíveis.

## Wi-Fi, dados móveis e rede corporativa

| Cenário | Como testar | Critério |
| --- | --- | --- |
| Wi-Fi comum | Permanecer 3 minutos na chamada | Voz inteligível e vídeo contínuo nos dois sentidos |
| 4G/5G | Sair, desligar Wi-Fi e entrar novamente pelo mesmo link | Novo acesso funciona; organização aprova o convidado novamente quando necessário |
| Troca durante a chamada | Alternar Wi-Fi → dados móveis e depois retornar | Registrar tempo de recuperação; se aparecer Reconectar, usar o botão e confirmar mídia real, sem duplicar a sessão |
| Rede da empresa | Repetir por 3 minutos em rede corporativa autorizada | HTTPS e TURN/TLS funcionam conforme a política local; não basta ver o próprio vídeo |
| Falta de conexão | Ativar modo avião por 15 segundos e restaurar a rede | Falha é perceptível; reconectar restaura o acesso quando a reunião ainda estiver aberta |
| Segundo plano | Trocar de aplicativo ou bloquear a tela por 30 segundos e voltar | Registrar suspensão do sistema e retomada. Não exigir câmera contínua com o navegador suspenso |

Se a rede corporativa bloquear a chamada, entregue ao administrador os destinos de **Test**: `test.jobforged.com`, `meet.test.jobforged.com` e `turn.test.jobforged.com`, TCP 443, incluindo WebSocket seguro e TURN sobre TLS. UDP 10000 é o caminho direto opcional para mídia. TURN/TLS não garante passagem por um proxy que aceite apenas HTTP ou por inspeção que proíba WebRTC. Não desative firewall, inspeção, VPN ou proteções corporativas para passar no teste; peça homologação à equipe de rede.

## Saída e encerramento

1. Saia apenas no celular. A pessoa no computador deve continuar na reunião.
2. Entre novamente pelo mesmo link e repita a aprovação.
3. Encerre a reunião pelo painel do organizador. Todos devem sair; o mesmo link deve impedir nova entrada.
4. Em outra reunião, entre no celular com uma conta da equipe e use a saída global da conta. Confira a remoção da chamada após a revalidação da sessão, sem encerrar para o outro participante.
5. Ao terminar, encerre e arquive as reuniões de teste. Não encerre a sessão ou a conta de outros operadores.

## Registro para devolução

Copie este bloco por aparelho/rede. Uma gravação curta pode ajudar, desde que não contenha dados reais, credenciais, notificações privadas ou outras pessoas sem autorização.

```text
Data/hora e fuso:
Modelo / Android ou iOS / versão:
Navegador / versão:
Rede: Wi-Fi, 4G/5G ou corporativa:
Empresa e nome da reunião de teste:
Entrada e aprovação: passou / falhou
Áudio nos dois sentidos: passou / falhou
Vídeo nos dois sentidos: passou / falhou
Tela recebida do computador: passou / falhou
Retrato, paisagem, teclado e controles: passou / falhou
Troca de rede e reconexão: resultado e tempo aproximado
Saída local, saída da conta e encerramento: passou / falhou
Passos exatos para reproduzir a falha:
Mensagem visível e captura sem informações privadas:
```

Uma rodada aprovada em Test registra compatibilidade dos aparelhos e redes usados. Não representa garantia de todas as redes, de operação em segundo plano ou de capacidade ilimitada.
