# SPEC-40: Spotify: playlists e dispositivos

**Issue:** #40 · **PRD:** F8 · M4 · item 18 (F11 orienta a atualização) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** rascunho · **Atualizada em:** 2026-12-04

## Contexto

O [PRD](../docs/prd.md#fatiamento) prevê controle de música em um celular de mesa, com leitura de relance e até dois toques nas ações usuais. A [SPEC-39](SPEC-39.md) entregou OAuth, Tocando agora e os controles remotos. A #40 completa a listagem e reprodução de playlists e a seleção e transferência de dispositivos Spotify Connect, com o áudio no aparelho Spotify.

## Objetivo

Quem usa o Skopia consegue tocar uma playlist da conta conectada no destino escolhido e transferir a reprodução entre aparelhos, sem sair do painel Spotify.

## Comportamento esperado

### Playlists

- O painel oferece **Playlists** quando a conta está conectada, inclusive quando nada está tocando. Ao abrir, busca a primeira página. Mostra o nome integral das playlists próprias ou seguidas que o Spotify devolver com o consentimento concedido. Cada item tem uma ação **Tocar [nome]** e um link **Abrir [nome] no Spotify**, construído de `https://open.spotify.com/playlist/<id>` com o ID base62 validado. A primeira página vazia informa que nenhuma playlist foi encontrada.
- **Carregar mais** busca uma única página adicional e acrescenta itens na ordem do Spotify, sem repetir IDs já presentes. Se vier uma página vazia com continuação válida, a lista mantém os itens já vistos e oferece **Carregar mais**. O estado de lista vazia definitiva só aparece se não houver itens nem próxima página. Na última página o botão desaparece. Enquanto uma página carrega, a lista anterior fica visível, com o botão desabilitado. Se a página falhar, conserva os itens e permite repetir só a página que falhou.
- Se Tocando agora está em `ready` com reprodução ou pausa e aparelho controlável com ID, tocar uma playlist envia um único comando diretamente para esse aparelho. Vale o estado de atualização da fonte existente. Um retrato obsoleto, pausado pelo runtime ou com erro não confirma destino. Sem destino confirmado, o diálogo pede que a pessoa selecione um aparelho apto. Após a seleção, o comando inicia a playlist nesse ID. **Voltar** ou **Fechar** cancela a escolha sem enviar comando. O início da playlist usa apenas `PUT /v1/me/player/play`, com `context_uri` e `device_id` explícitos, inclusive quando for preciso escolher o destino no diálogo.

### Dispositivos

- **Dispositivos** abre a lista atual do Spotify Connect a partir do mesmo painel. A lista identifica o aparelho ativo e exibe os outros pelo nome. Um aparelho restrito ou sem ID aparece com indicação de indisponível e sem ação habilitada. O ativo fica sem ação de transferência e pode ser selecionado no fluxo de playlist, inclusive sem faixa em reprodução. A lista vazia ou sem destino utilizável orienta abrir o Spotify no aparelho e oferece **Atualizar dispositivos**.
- Selecionar outro aparelho controlável em **Dispositivos** envia um único `PUT /v1/me/player`, com `device_ids` contendo só aquele ID e `play: false`. A transferência preserva o estado atual de reprodução ou pausa conforme o contrato do Spotify. Após o aceite, atualiza Tocando agora e, com o seletor ainda aberto e visível, consulta a lista de dispositivos uma vez. Se a lista ainda mostrar o aparelho anterior como ativo, trata o novo como aguardando confirmação e oferece atualização explícita. Se a transferência não for possível sem sessão de reprodução, o painel informa a indisponibilidade e permite atualizar a lista ou iniciar uma playlist pelo seletor.
- O primeiro comando adquire uma trava síncrona antes do envio. Enquanto houver resposta pendente, a trava é compartilhada entre controles, reprodução e transferência, inclusive para acionamentos imediatos por teclado ou toque. Uma resposta `404` na transferência informa que o aparelho está indisponível. Em reprodução de playlist, informa que a playlist ou o aparelho está indisponível, pois a API pode não distinguir os dois. Em ambos os casos o diálogo preserva o contexto e oferece atualizar a lista pertinente. Timeout, erro de rede ou resposta incerta não repetem o comando nem tratam a ação como confirmada.

### Consentimento, disponibilidade e navegação

- Uma conexão antiga com os escopos de reprodução preserva os controles atuais e a seleção de dispositivos. **Playlists** mostra **Reconectar Spotify** quando falta `playlist-read-private`, sem chamar a listagem externa, revogar tokens ou exigir desconexão prévia. O OAuth existente solicita esse escopo junto aos atuais e confirma os três escopos na resposta de troca antes de gravar a conexão. Resposta sem escopo confirmado, concessão parcial, recusa e cancelamento preservam a conexão anterior. A falta de confirmação dos escopos volta ao painel ou às configurações com uma mensagem que permite tentar de novo. Depois do retorno bem-sucedido, a lista carrega no próximo toque em **Playlists**. O refresh conserva o escopo efetivo da geração renovada se a resposta não informar outro.
- Sessão Skopia ausente ou expirada produz `401 unauthorized` e orientação para entrar de novo. Autorização Spotify revogada ou expirada após o tratamento de refresh produz `403 spotify_unauthorized` e ação de reconectar. Falta de escopo de playlists, conta ou dispositivo restrito, ausência de configuração, lista vazia e falha temporária têm mensagens distintas. Um `429` da Web API ou da renovação exibe o tempo de `Retry-After` e bloqueia novas operações de Web API e renovação durante a espera, inclusive a atualização de Tocando agora. Operações já enviadas podem terminar, sem encurtar o bloqueio. A tentativa explícita volta a poder enviar requisições no fim do prazo. A navegação de autorização e a troca inicial de código mantêm o contrato da #39.
- As listas carregam por intenção, quando abertas, paginadas ou atualizadas. Nenhuma busca de catálogo repete o polling de Tocando agora. Abrir ou atualizar exige painel atual, aba visível e modo noturno inativo. Fechar, trocar de painel, ocultar a aba ou entrar no modo noturno encerra o diálogo, cancela leituras pendentes ou descarta respostas obsoletas. Não há persistência no navegador de listas, destino escolhido ou IDs de dispositivos.

## Telas

### spotify-playlists

**Rota:** `/`, painel Spotify do carrossel.

**O que aparece:** Botão **Playlists** no painel conectado. Diálogo nomeado com a marca Spotify, a lista, as ações das playlists e fechamento. Se falta aparelho ativo utilizável, o mesmo diálogo exibe os aparelhos com **Voltar** para a lista.

**Ações:** Tocar no destino ativo, tocar após escolher aparelho, abrir a playlist no Spotify, carregar mais, tentar de novo, reconectar, voltar e fechar.

| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Conta autorizada com playlists e dispositivo ativo | sim |
| escolher-destino | Tocar uma playlist sem um aparelho ativo confirmado | sim |
| vazio | Primeira página sem playlists | sim |
| permissao | Conta conectada com escopos da #39 | sim |
| erro | Spotify simulado responde `502` à listagem | sim |
| carregando | Primeira página ou página seguinte aguardando resposta | não — verificação automatizada com resposta suspensa |

**Referência:** nenhuma.

### spotify-dispositivos

**Rota:** `/`, painel Spotify do carrossel.

**O que aparece:** Botão **Dispositivos** e diálogo nomeado com a lista, indicação de ativo e estados de disponibilidade. O cabeçalho apresenta o nome do destino atual quando informado por Tocando agora.

**Ações:** Selecionar outro dispositivo para transferir, atualizar lista e fechar. Ao escolher destino de playlist, o rótulo informa que a seleção vai iniciar a playlist no aparelho.

| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Spotify simulado retorna um ativo, um destino apto e um restrito | sim |
| vazio | Lista sem aparelhos | sim |
| erro | Listagem falha ou destino desaparece | sim |
| carregando | Consulta de aparelhos aguardando resposta | não — verificação automatizada com resposta suspensa |

**Referência:** nenhuma.

Os dois diálogos seguem o [design do Skopia](../docs/design.md#layout-e-espaçamento), cabem no espaço visível de 667 × 375 px em paisagem, 390 × 844 px em retrato e 1440 × 900 px no desktop, e respeitam as bordas seguras. Se uma lista exceder o espaço, só a área da lista rola. Os controles têm alvos de pelo menos 44 × 44 px. O diálogo recebe o foco, mantém Tab dentro dele, fecha com Escape e devolve o foco ao botão de abertura quando o painel permanece ativo. Setas e toques dentro do diálogo não navegam o carrossel. Erros e mudanças de estado são anunciados com a semântica apropriada.

## Critérios de aceite

| ID | Critério | Verificação |
|---|---|---|
| CA1 | Com a conta conectada, abrir **Playlists** carrega os itens, inclusive uma playlist privada autorizada, com nome, atribuição Spotify e link acessível para o identificador correto. A página seguinte só é buscada por ação explícita, mantém a ordem e elimina IDs duplicados. Página vazia com continuação mantém **Carregar mais**. Sem itens nem continuação, aparece a mensagem de lista vazia. Falhar na página seguinte preserva o resultado anterior e permite repetir aquela página. | E2E com Spotify simulado e respostas paginadas, vazias e de falha |
| CA2 | Selecionar playlist com retrato `ready` e aparelho ativo apto envia exatamente um comando com URI e ID esperados. Sem aparelho confirmado, inclusive com retrato obsoleto, escolher um destino apto envia um comando de reprodução diretamente para ele, sem transferência intermediária. Voltar ou fechar sem escolher não envia comandos. | E2E com log de chamadas do Spotify simulado |
| CA3 | A lista identifica o ativo, desabilita aparelhos sem ID ou restritos e permite transferir para outro com um único ID e `play: false`. Em reprodução e em pausa, a interface confirma o novo aparelho apenas quando o Spotify o informa como ativo. Se a resposta ainda indicar o anterior, apresenta a confirmação pendente. Lista vazia ou sem aparelho apto tem orientação e ação de atualizar. | E2E da interface e do contrato com Spotify simulado |
| CA4 | Conexão anterior à #40 consegue continuar usando os controles e dispositivos. Abrir playlists conduz à ação **Reconectar Spotify**, sem consultar a listagem externa. Consentimento confirmado libera a lista. Ausência de escopos confirmados, concessão parcial, cancelamento e recusa mantêm a conexão anterior apta a usar os controles e selecionar dispositivos. | E2E do OAuth simulado com escopo antigo, consentimento e recusa, mais teste DB de escopo da geração efetiva após refresh |
| CA5 | Com sessão Skopia expirada, as duas listagens e o comando devolvem `401 unauthorized` e não chamam o Spotify. Com sessão válida e autorização Spotify revogada, a interface pede reconexão com mensagem distinta. Configuração ausente, conta ou dispositivo restrito e falha temporária têm mensagens próprias. | E2E das rotas, UI e log do Spotify simulado, mais teste de componente para configuração ausente |
| CA6 | O comando recusa origem inválida com `403`. Com sessão e origem válidas, corpo vazio, IDs vazios ou inválidos, ação desconhecida e corpo acima de 1024 bytes devolvem `400`, sem chamada externa. Corpo válido de exatamente 1024 bytes permanece permitido. | E2E das rotas e unitário do parser, incluindo o limite em bytes |
| CA7 | Duas ativações enquanto o primeiro comando está pendente resultam em uma única mutação, inclusive se a segunda tentativa usar outra ação entre os controles da #39, reprodução e transferência. Timeout, rede indisponível, `429` e erro do Spotify não causam reenvio. Em `404` ou restrição do destino, o painel mantém a lista pertinente e permite revalidar a seleção. | E2E com resposta suspensa e contagem de mutações por destino e ação |
| CA8 | Offset ausente começa em 0. Offset inválido, duplicado na mesma URL, negativo ou superior a 100000 resulta em `400` sem chamada externa. 0 e 100000 são aceitos. Uma página sem continuação ou cujo próximo offset excede o limite não produz **Carregar mais**. Links de continuação da API jamais são seguidos como URLs. | E2E do contrato e teste do cliente com páginas no limite e URL externa simulada |
| CA9 | Um `429` da Web API Spotify ou da renovação impede novas operações de Web API e renovação antes do prazo, inclusive atualização manual. Uma resposta atrasada não encurta a espera. No instante do prazo ou depois, uma nova tentativa é permitida. As respostas trazem duração de espera e os dados de erro são sanitizados. | E2E com log durante bloqueio e teste DB com instante controlado no limite |
| CA10 | O polling e os controles da #39 seguem funcionando. Nenhuma busca nova de lista parte sem interação, com diálogo fechado, fora do painel ativo, com aba oculta ou modo noturno. Uma resposta tardia não reabre nem repovoa o diálogo encerrado. | E2E por região e nome acessível, com log das rotas e respostas controladas |
| CA11 | Em 667 × 375, 390 × 844 e 1440 × 900 px os diálogos ficam contidos e legíveis. Todos os controles têm alvo de pelo menos 44 × 44 px. Teclado, Escape, foco de retorno e navegação do carrossel funcionam conforme descrito. | E2E de geometria nos três tamanhos e teclado, mais `make screenshots` para os estados previstos |
| CA12 | A conta Premium autorizada em ambiente de homologação concede o novo escopo, lista uma playlist privada e inicia a playlist em um aparelho real. A transferência entre dois aparelhos disponíveis é verificada com música tocando e em pausa. | Manual antes do merge, com Spotify Connect e dois aparelhos. Registre quais aparelhos e estados foram efetivamente verificados |

**Casos adversariais não aplicáveis:** ID de outro usuário Skopia — o produto tem usuário único, as rotas derivam a conta da sessão e os identificadores recebidos são de recursos Spotify, submetidos à autorização do provedor.

## Fora de escopo

- Busca na biblioteca, navegação por faixas, criação ou edição de playlists, escopos de escrita de playlists e cobertura específica que exija `playlist-read-collaborative`.
- Reprodução de áudio no navegador, seleção de vários dispositivos, persistência de aparelho favorito e mudanças no design system ou em outros painéis.

## Desenho técnico

### Arquivos e módulos

- `src/lib/spotify/client.ts`, `store.ts`, `types.ts` e `command.ts` — listar, sanitizar e mapear as respostas. Reaproveitar OAuth, escopo persistido, validação de origem, refresh por geração, tratamento de limite e parser. Estender as ações atuais com `play_playlist` e `transfer_playback`.
- `src/app/api/spotify/playlists/route.ts` e `src/app/api/spotify/player/devices/route.ts` — novas leituras autenticadas. `src/app/api/spotify/player/command/route.ts` — entrada existente das mutações. `src/app/api/spotify/auth/start/route.ts` e `auth/callback/route.ts` usam o mesmo fluxo OAuth e persistência de escopo.
- `src/lib/spotify/fetch-spotify.ts`, `src/components/spotify/spotify-panel.tsx` e um componente local de diálogo — listas, estado por intenção e comandos partilhados com os controles existentes. Reusar `spotifySource`, `usePanelScope`, `SourceStatus` e marca Spotify. Usar diálogo modal nativo com fechamento local e conter a propagação de setas e gestos antes dos ouvintes do carrossel. A visibilidade da aba vem de `document.visibilityState`.
- `src/lib/spotify/client.db.test.ts`, `command.test.ts`, `src/components/spotify/spotify-panel.test.tsx`, `e2e/fake-spotify.ts`, `e2e/spotify.ts`, `e2e/spotify.spec.ts` e `e2e/telas/spotify.spec.ts` — contratos, estados, testes e capturas do Spotify.

### Dados e interfaces

Usar `spotify_connections.scope` e os registros existentes. Conferir os escopos completos da mesma geração do token que a operação usará, inclusive após refresh ou reconexão concorrente. Nenhum token, corpo bruto, ID de usuário ou credencial sai do servidor. Nenhum arquivo extra precisa entrar no empacotamento do Next.js.

| Interface Skopia | Contrato |
|---|---|
| `GET /api/spotify/playlists?offset=0` | `200 { items: [{ id, name }], nextOffset }`. `offset` decimal inteiro opcional e único de 0 a 100000. O servidor usa `limit=20` e calcula `nextOffset` somando 20 ao offset pedido quando o provedor indica página seguinte e o valor cabe no intervalo. Na última página, `nextOffset: null`. `403 spotify_playlist_scope_required` quando falta consentimento. |
| `GET /api/spotify/player/devices` | `200 { devices: [{ id, name, isActive, isRestricted }] }`. `id` pode ser nulo. O servidor usa `GET /v1/me/player/devices`. |
| `POST /api/spotify/player/command` | Aceita `{ action: "play_playlist", playlistId, deviceId }` e `{ action: "transfer_playback", deviceId }`. `playlistId` é base62. `deviceId` é uma string opaca sem caracteres de controle nem espaços nas pontas. String vazia, valor não textual e corpo acima do limite existente são inválidos. O servidor compõe URI de playlist, codifica o ID de destino e envia JSON aos endpoints fixos. O endpoint mantém o contrato existente de sessão, origem, corpo JSON e `200 { ok: true }`. |

Todas as rotas usam `requireSession()`, o segredo permanece no cliente server-only e todas as respostas seguem `Cache-Control: no-store`. Listagens validam a estrutura recebida e reutilizam a renovação única em leitura, `429` e `Retry-After`, timeout e tratamento de erros da #39. Resposta externa inválida vira `502 spotify_invalid_response`. Chamadas de escrita nunca são repetidas automaticamente. Dados enviados pelo navegador não selecionam a conta conectada, a origem externa ou a URL da integração. Os erros seguem os [ADRs 0006](../docs/adr/0006-integracoes-externas-no-servidor.md) e [0007](../docs/adr/0007-respostas-dos-route-handlers-de-integracao.md).

### Decisões para aprovação

- **Escopo de leitura mínimo.** Pedir `playlist-read-private` e oferecer novo consentimento no OAuth existente. Preservar a conexão é preferível a exigir desconexão ou pedir o escopo adicional de colaboração na primeira entrega. (recomendação da triagem)
- **Dispositivos disponíveis sob demanda.** O usuário escolhe no inventário atual do Spotify Connect. O destino padrão de playlists é o ativo confirmado. A consulta sob demanda reduz chamadas de listagem em comparação com polling de dispositivos. (recomendação da triagem)
- **Comandos independentes.** A transferência preserva o estado de reprodução. O início da playlist aponta diretamente para um aparelho. Encadear transferência e reprodução dependeria de uma ordenação que a API não assegura. (recomendação da triagem)
- **Listas em diálogo do próprio painel.** O painel mantém o tamanho fixo e os alvos dos controles. Um diálogo evita inserir rolagem no carrossel e mantém a navegação da lista no contexto do Spotify.

### Fontes da documentação

- Spotify Web API, consultada em 2026-12-04 — [listagem paginada e escopo de playlists](https://developer.spotify.com/documentation/web-api/reference/get-a-list-of-current-users-playlists), [permissões de playlists colaborativas](https://developer.spotify.com/documentation/web-api/concepts/playlists#reading-a-playlist) e [restrições de itens em Development Mode](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide).
- Spotify Web API, consultada em 2026-12-04 — [dispositivos e IDs](https://developer.spotify.com/documentation/web-api/reference/get-a-users-available-devices), [transferência](https://developer.spotify.com/documentation/web-api/reference/transfer-a-users-playback) e [iniciar reprodução](https://developer.spotify.com/documentation/web-api/reference/start-a-users-playback).
- Spotify Web API, consultada em 2026-12-04 — [Authorization Code](https://developer.spotify.com/documentation/web-api/tutorials/code-flow), [renovação de tokens](https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens), [modos de acesso e conta Premium](https://developer.spotify.com/documentation/web-api/concepts/quota-modes) e [limites](https://developer.spotify.com/documentation/web-api/concepts/rate-limits).
- Spotify for Developers, consultado em 2026-12-04 — [atribuição, legibilidade e links de metadados](https://developer.spotify.com/documentation/design).

**ADR:** nenhum. Aplicam-se os ADRs 0004, 0006 e 0007 e as decisões da SPEC-39.

## Testes

- Rodar `make lint` cedo, com ESLint, Prettier e tipos, e repetir no candidato final junto de `make test`, `make e2e` e `make screenshots`.
- Reutilizar o Spotify simulado e os bancos locais separados. Usar seleção por papéis e nomes acessíveis dentro do painel e do diálogo, sem contar o total de painéis. Controlar respostas suspensas e conferir chamadas causais do fake, sem esperas fixas. Executar E2E e capturas em sequência por compartilharem portas e banco. Em conflito PostgreSQL, usar `POSTGRES_PORT` alternativo e ajustar as três URLs de banco com configuração de dev da worktree.
- As capturas de `e2e/telas/spotify.spec.ts` seguem `<tela>--<estado>--celular.png` e `<tela>--<estado>--computador.png`, com os projetos Playwright existentes. Separar evidência do Spotify simulado e homologação real do CA12.

## Passos de produção

nenhum. Uma conta previamente conectada pode conceder a permissão adicional pela ação do painel após uma implantação autorizada.

## Riscos e dúvidas

- Premium e a allowlist do Development Mode condicionam a homologação. Alguns modelos não aparecem no Spotify Connect, e um aparelho listado pode perder disponibilidade entre leitura e ação. O Skopia apresenta a indisponibilidade e permite revalidar a seleção.
- Uma playlist seguida pode vir sem o campo de itens em Development Mode. A listagem e a reprodução usam apenas o identificador e o nome, com validação da permissão na API. As evidências automatizadas não comprovam disponibilidade em um aparelho ou conta reais.

## Histórico

- 2026-12-04 — criação.
