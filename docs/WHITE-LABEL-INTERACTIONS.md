# Interações das páginas white label

Cabeçalho e rodapé usam `NavigationLink` e `publicNavigationHref`. Todos os itens mantêm tipografia, espaçamento, raio e altura mínima de 44 px. Sem destino válido, o item recebe `aria-disabled`, não entra na sequência de Tab e não navega. A ajuda no editor explica como ativá-lo.

Nos portais empresariais, os links usam superfície e borda visíveis também em repouso; a aparência de controle não depende de hover. Itens sem destino usam borda tracejada. CandidateBrand/CandidateIdentity preservam a empresa no acesso, perfil/currículo, candidatura e páginas de segurança. O contexto visual de novos links de e-mail vem do portal validado pelo signup intent no banco; nunca concede permissões. Preferências públicas usam uma chave por slug, inclusive quando empresas são acessadas pelo mesmo host Test.

HTTPS externo abre outra aba com noopener/noreferrer. Protocolos executáveis, URLs com credenciais e destinos administrativos são rejeitados. As seções #vagas, #cultura e #contato funcionam nas duas regiões; seções ocultas ficam indisponíveis. A migration 0078 mantém o contrato SQL do rodapé alinhado ao componente sem modificar snapshots existentes.

O componente AdaptiveNavigation decide pelo espaço real. A lista permite textos longos e rolagem interna; fecha ao escolher destino, clicar fora, sair pelo teclado ou pressionar Escape. Escape devolve o foco ao acionador. A navegação de seção é restrita ao portal atual, respeita redução de movimento, move o foco para o destino e considera o cabeçalho fixo. Isso também vale para a prévia no editor.

Portal e detalhe de vaga usam `usePortalTheme`: a configuração da empresa determina o tema inicial; apenas com alternância permitida a preferência do visitante tem precedência. Essa preferência é armazenada por organização, separada de jobforged-theme. O tema do documento é restaurado na saída. Logos, ícone da aba, scrollbar e loader acompanham a mesma seleção nas duas páginas.

O fundo dedicado do portal e os tons de seção são derivados de portalBackground. Cores e estados da navegação usam os tokens contextuais de cabeçalho e rodapé, sem regras locais que substituam o hover/foco compartilhado. Botões e formulários continuam usando os componentes do Design System.

Validação reproduzível: tests/visual-portal/README.md. A matriz sintética cobre cinco templates, quatro larguras e dois temas, além de textos longos, links indisponíveis e teclado. journey.mjs verifica toque, busca, detalhes de oportunidade, tema persistente, acesso/cadastro/recuperação e seções ocultas. Não publica personalizações de empresas reais nem envia dados de candidatos.

## Editor de destinos obrigatórios

MenuDestinationField é compartilhado entre cabeçalho, rodapé, banners e ações. Primeiro, um grupo de escolhas nativas solicita **Seção da página** ou **Link externo**. Seção exibe apenas SelectField com áreas disponíveis; Link externo exibe apenas TextField de URL HTTPS, com instrução de abertura em nova aba. Campos novos obrigatórios começam sem tipo escolhido. A escolha é independente do texto: apagar o endereço mantém o input visível e obrigatório, inclusive em ações opcionais; somente a escolha explícita Sem interação/Ocultar botão remove a ação. #vagas, #cultura e #contato são gerados sem digitação manual. Ao clicar, o portal rola até a seção; respeita redução de movimento e move o foco. Páginas internas legadas são preservadas em uma opção de leitura, que pode ser substituída pelos dois novos tipos.

A migration 0080 adiciona validação ao contrato existente, sem apagar configurações ou histórico. Destinos em branco, âncoras inválidas e seções ocultas impedem novos salvamentos. Itens antigos sem destino permanecem no editor para correção ou remoção; não recebem URLs inventadas. O domínio próprio e /slug continuam resolvendo a mesma configuração publicada em Test. Live é independente e não recebe esta publicação.

## Banners e ações das seções

O mesmo seletor atende o botão principal, o secundário e o convite final em `portal.actions`, além de `banners[].link`. Os botões podem ser ocultados explicitamente. Banners podem usar Sem interação; com destino configurado, a imagem e o CTA usam o mesmo endereço e `buttonText` aparece no botão. Links de WhatsApp/contato e redes sociais compartilham o campo com opção de ausência, mantendo destinos externos; e-mail continua usando input de e-mail. Login, filtros, paginação, detalhes de vaga e candidatura preservam suas ações funcionais e componentes do Design System.

As seções disponíveis são Início, Vagas e, conforme a página, Destaques, Banners, Cultura, Convite e Contato. Cada alvo tem ID estável e scroll/foco compartilhados. Banners exclusivos do portal podem rolar para seções; banners usados no painel recebem destinos externos porque o painel não contém essas seções. Documentos antigos sem `actions` mantêm seus destinos anteriores. A migration 0081 valida os valores originais e acrescenta a projeção pública sem reescrever dados/histórico.

O carrossel coloca controles e CTA em uma faixa com quebra responsiva, evitando sobreposição sobre imagens pequenas. Setas funcionam por teclado/toque; há pausa explícita, pausa por foco/hover e ausência de autoplay com movimento reduzido. Destinos de seção usam a aba atual e o scroll do portal; HTTPS externo abre com noopener/noreferrer. O link duplicado na imagem fica fora do Tab quando há CTA visível para a mesma ação.
