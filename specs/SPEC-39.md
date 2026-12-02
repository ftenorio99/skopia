# SPEC-39: Spotify: OAuth do usuário, tocando agora e controles

**Issue:** #39 · **PRD:** F8, F11 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** rascunho · **Atualizada em:** 2026-12-02

## Contexto
O painel Spotify (F8 do PRD) permite acompanhar a faixa em reprodução e controlar a música com um ou dois toques no painel de mesa (667 × 375 px em paisagem), operando remotamente via Spotify Connect sem reproduzir áudio no navegador. Seguindo o [ADR 0006](docs/adr/0006-integracoes-externas-no-servidor.md), o [ADR 0007](docs/adr/0007-respostas-dos-route-handlers-de-integracao.md) e o [ADR 0004](docs/adr/0004-runtime-de-atualizacao-no-navegador.md), toda a comunicação OAuth e de Web API ocorre no servidor com tokens cifrados no PostgreSQL, enquanto o painel no navegador reutiliza o runtime de atualização por fonte a cada 5 s apenas quando visível.

## Objetivo
Ao concluir esta issue, o usuário autenticado no skopia consegue conectar e desconectar sua conta Spotify via OAuth no servidor, visualizar o estado completo do "Tocando agora" a cada 5 s apenas com o painel ativo e visível, e operar os controles remotos de reprodução (tocar, pausar, anterior, próxima, aleatório, repetir e volume em passos de 5%).

## Comportamento esperado

### 1. Fluxo OAuth exclusivamente no servidor e proteção contra CSRF / open redirect
1. **Início da conexão (`GET /api/spotify/auth/start?origin=panel|settings`):**
   - Exige sessão autenticada no skopia (`src/proxy.ts` + `requireSession()`). Sem sessão, redireciona para `/login` (ou responde `401`).
   - Verifica se `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` e `SPOTIFY_TOKEN_ENCRYPTION_KEY` estão configuradas e válidas; caso contrário, redireciona para a origem permitida com `?spotify=not_configured` (ou responde `503 { error: "spotify_not_configured" }` quando `Accept: application/json`).
   - Valida `origin` contra uma lista restrita de destinos internos permitidos (`panel` → `/?panel=spotify`; `settings` → `/settings`), descartando qualquer URL arbitrária ou externa (prevenção de open redirect; padrão `panel` se ausente ou inválido → `400` se malformado/malicioso, ou `panel`/`settings` estritamente enumerados).
   - Gera `state` aleatório de 32 bytes (`crypto.randomBytes(32).toString("base64url")`) e `code_verifier` PKCE S256 (`code_challenge = base64url(sha256(code_verifier))`), gravando o hash SHA-256 do `state`, `userId`, `sessionId` (ID da sessão Better Auth), `origin`, `codeVerifierEnc` (cifrado) e `expiresAt` (10 minutos) na tabela `spotify_oauth_states`.
   - Redireciona (`302`) para `<SPOTIFY_ACCOUNTS_URL>/authorize` com `response_type=code`, `client_id`, `scope="user-read-playback-state user-read-currently-playing user-modify-playback-state"`, `redirect_uri`, `state` e `code_challenge` (`code_challenge_method=S256`).
2. **Callback (`GET /api/spotify/auth/callback`):**
   - Exige sessão autenticada no skopia (`requireSession()`).
   - Lê `state`, `code` e `error` da query string. Se `state` estiver ausente ou vazio, redireciona para `/?panel=spotify&spotify=error`.
   - Consome o registro de `spotify_oauth_states` **atomicamente** em uma única operação `DELETE FROM spotify_oauth_states WHERE state_hash = $1 RETURNING *` (garantia de **uso único** contra replay e duplo envio).
   - Se nenhum registro for retornado: redireciona para `/?panel=spotify&spotify=expired`.
   - Valida que `row.expiresAt > now`, `row.userId === session.user.id` e `row.sessionId === session.session.id` (vinculação à sessão autenticada e proteção contra CSRF). Se expirado → redireciona para o destino mapeado de `row.origin` com `?spotify=expired`; se `userId`/`sessionId` divergir → rejeita com `403` / redireciona com `?spotify=error` sem gravar tokens.
   - Se o Spotify retornou `error=access_denied`: redireciona para o destino mapeado de `row.origin` com `?spotify=cancelled`. Se retornou outro `error` ou `code` ausente: redireciona com `?spotify=error`.
   - Troca `code` + `code_verifier` + `client_id` + `client_secret` em `POST <SPOTIFY_ACCOUNTS_URL>/api/token`. Em falha da troca: redireciona para o destino mapeado com `?spotify=error`.
   - Cifra `access_token` e `refresh_token` com AES-256-GCM (nonce único por operação), faz upsert em `spotify_tokens` para `session.user.id` e redireciona (`302`) para o destino mapeado (`/?panel=spotify&spotify=connected` ou `/settings?spotify=connected`), com `Cache-Control: no-store`.
3. **Estados de retorno OAuth visíveis na UI:**
   - Tanto no painel Spotify quanto em `/settings`, o parâmetro `?spotify=` exibe feedback claro e distinto para `connected` (autorização concluída), `cancelled` (autorização cancelada pelo usuário), `expired` (solicitação expirada, peça para tentar novamente) e `error` / `not_configured` (autorização malsucedida ou Spotify não configurado).
4. **Desconexão explícita (`/settings`):**
   - Disponível exclusivamente na seção "Integrações" de `/settings` (não no painel do carrossel), com passo de confirmação explícita ("Desconectar Spotify" → diálogo/confirmação "Confirmar desconexão" / "Cancelar").
   - Ao confirmar, `DELETE /api/spotify/auth` (protegido por `requireSession()`) remove a linha de `spotify_tokens` do usuário no PostgreSQL, limpa o estado local e exibe mensagem confirmando a desconexão local com link e instrução para revogar o acesso diretamente na conta Spotify (`https://www.spotify.com/account/apps/`).

### 2. Armazenamento cifrado, comportamento da chave e ausência de segredos em logs
- A tabela `spotify_tokens` persiste `accessTokenEnc`, `refreshTokenEnc`, `expiresAt` e `scope` por `userId` (`user.id`).
- Cifra simétrica **AES-256-GCM** (`node:crypto`):
  - Chave dedicada em `SPOTIFY_TOKEN_ENCRYPTION_KEY` (32 bytes codificados em base64 ou hex de 64 caracteres), **estritamente separada de `BETTER_AUTH_SECRET`** (sem fallback).
  - Cada operação de cifra (inclusão, renovação ou atualização) gera um **nonce/IV criptográfico único de 12 bytes** (`crypto.randomBytes(12)`), armazenado no formato versionado `v1:<iv_b64>:<authTag_b64>:<ciphertext_b64>`.
- **Ausência, alteração ou invalidade da chave:**
  - Se `SPOTIFY_TOKEN_ENCRYPTION_KEY` estiver ausente ou com formato/tamanho inválido (≠ 32 bytes), a aplicação sobe e o `next build` passa normalmente (ADR 0006), mas qualquer endpoint `/api/spotify/*` responde `503 { error: "spotify_not_configured" }`.
  - Se a chave for rotacionada/alterada com tokens já gravados, a verificação do `authTag` do GCM falha na decifração: o servidor trata o registro como ilegível/inválido sem vazar dados nos logs, remove ou invalida o token corrompido (ou solicita nova conexão) e responde `403 { error: "spotify_unauthorized" }` para o usuário reconectar.
- **Logs:** nenhum log do servidor, resposta HTTP ou mensagem de erro registra `access_token`, `refresh_token`, `client_secret`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `code`, `code_verifier` ou o corpo bruto das respostas do Spotify.

### 3. Renovação concorrente segura e expiração/revogação
- Antes de chamar `GET /me/player` ou endpoints de controle, o servidor verifica `expiresAt` com margem de segurança de 60 segundos (`expiresAt <= now + 60_000`).
- **Concorrência entre requisições e abas:** a leitura/renovação usa trava transacional no PostgreSQL (`SELECT ... FOR UPDATE` na linha de `spotify_tokens` do usuário em transação + single-flight em memória por `userId`). Se outra requisição/aba já renovou o token enquanto a segunda aguardava a trava, a segunda lê o `access_token` e `expires_at` recém-persistidos e **não** dispara uma segunda chamada a `/api/token`.
- **Preservação do `refresh_token`:** se a resposta de `POST /api/token` com `grant_type=refresh_token` omitir `refresh_token`, o servidor **preserva** o `refresh_token` anterior cifrado no banco (cifrando novamente com novo nonce ou mantendo o registro íntegro).
- **Revogação e expiração:** se `/api/token` responder `400` (`invalid_grant`) ou `401`, ou se a Web API responder `401` após o token válido ter sido revogado externamente, o servidor remove o registro inválido em `spotify_tokens` e responde `403 { error: "spotify_unauthorized" }` (`Cache-Control: no-store`).

### 4. Estados de disponibilidade, reprodução, rate limits e comandos
O endpoint `GET /api/spotify/player` consulta preferencialmente **`GET <SPOTIFY_API_URL>/v1/me/player`** como fonte única de estado (sem chamadas redundantes) e mapeia todos os **9 estados** distintos na UI:

| # | Estado | Origem / Resposta | Exibição e ações no painel Spotify |
|---|---|---|---|
| 1 | **Spotify não configurado** | `503 { error: "spotify_not_configured" }` | Aviso claro de integração não configurada no servidor; sem botão de conectar nem polling contínuo de erro. |
| 2 | **Conta não conectada** | `200 { status: "disconnected" }` (sem tokens no banco) | Mensagem orientando conectar a conta e botão **"Conectar Spotify"** (`GET /api/spotify/auth/start?origin=panel`). |
| 3 | **Autorização expirada** | `403 { error: "spotify_unauthorized" }` | Aviso de autorização expirada/revogada (distinto de sessão do skopia) e botão **"Reconectar Spotify"**. |
| 4 | **Sem reprodução disponível** | `GET /me/player` retorna `204 No Content` → servidor responde `200 { status: "idle" }` | **Não** é tratado como erro de autenticação. Exibe "Nada tocando no momento", orientação para abrir o Spotify e iniciar reprodução em um dispositivo compatível, e link externo **"Abrir Spotify"** (`https://open.spotify.com`). Controles desabilitados/ocultos. |
| 5 | **Reprodução pausada** | `200 { status: "paused", ... }` (`is_playing: false`) | Capa 1:1 limpa, faixa, artista, álbum, progresso, nome do dispositivo ativo, atribuição Spotify e controles habilitados conforme `actions.disallows`. |
| 6 | **Reprodução ativa** | `200 { status: "playing", ... }` (`is_playing: true`) | Igual ao estado pausado, com botão de pausa ativo e barra de progresso/tempo. |
| 7 | **Dispositivo indisponível ou restrito** | Comando retorna `404 NO_ACTIVE_DEVICE`, `403` (restrição/Premium) ou `device.supports_volume === false` / `actions.disallows` | Controles não suportados pelo dispositivo ou estado ficam **desabilitados** (e volume indisponível mostra indicação sem enviar comando inválido). Se um comando ainda assim receber `NO_ACTIVE_DEVICE` ou `403`, exibe aviso orientando iniciar/verificar dispositivo Premium no Spotify, sem assumir efeito local. |
| 8 | **Limitação de requisições** | `429 { error: "spotify_rate_limited", retryAfterSeconds }` (com cabeçalho `Retry-After` preservado) | Exibe aviso de limite temporário do Spotify e respeita o intervalo `Retry-After` antes da próxima consulta automática. |
| 9 | **Serviço temporariamente indisponível** | `502 { error: "spotify_unavailable" \| "spotify_invalid_response" }` | Exibe estado de indisponibilidade temporária com botão manual **"Tentar de novo"**. |

- **Comandos (`POST /api/spotify/player/command`):**
  - Ações aceitas: `play`, `pause`, `next`, `previous`, `shuffle` (`state: boolean`), `repeat` (`state: "track" | "context" | "off"`), `volume` (`percent: number`, inteiro de `0` a `100` em passos de `5`).
  - **Volume:** botões `-` e `+` em passos de **5 pontos percentuais** (limitado a `[0, 100]`, ex.: `Math.max(0, current - 5)` / `Math.min(100, current + 5)`), com valor atual visível (`45%`) e alvos de toque ≥ 44 × 44 px. Sem slider contínuo. Se `supports_volume === false` ou `volume_percent === null`, botões ficam desabilitados com indicação de volume indisponível.
  - **Comandos com efeitos indeterminados:** em caso de timeout, erro de rede, `404 NO_ACTIVE_DEVICE`, `403`, `429` ou `502`, o cliente **não** aplica estado otimista permanente; exibe o aviso correspondente e aguarda a atualização controlada.
  - **Atualização pós-comando:** após resposta `200` do comando, dispara uma única atualização controlada via `runtime.refresh(spotifySource)` (com debounce/atraso curto ~300 ms para o Spotify Connect refletir a mudança), **sem** criar timers ou loops paralelos de polling.

### 5. Suspensão de polling fora do painel ativo
- A fonte `spotifySource` usa `defineSource` com `refreshPolicies.spotifyNowPlaying` (`intervalMs: 5_000`, `staleAfterMs: 30_000`) e `cache: false` (dado efêmero).
- Como o painel está dentro de `PanelScope` no carrossel e sob `RefreshRuntimeProvider` + `NightModePause`, o polling de 5 s só executa quando:
  1. o painel Spotify é o painel ativo no carrossel (`active === true`),
  2. a aba do navegador está visível (`document.visibilityState === "visible"`), e
  3. o modo noturno está desativado (`paused === false`).
- Fora do painel ativo, com aba oculta ou em modo noturno, **nenhuma** consulta periódica é disparada.

### 6. Atribuição visual Spotify e fronteira com a #40
- Exibe o logotipo/ícone oficial do Spotify junto ao painel, respeita a proporção 1:1 da capa do álbum (sem cortar nem distorcer) e os metadados (título, artista, álbum).
- **Nunca** sobrepõe controles, textos, badges ou elementos próprios sobre a imagem da capa.
- **Não** reproduz áudio no navegador (sem Web Playback SDK).
- **Fronteira com a #40:** não lista dispositivos disponíveis, não transfere reprodução entre dispositivos, não lista/abre playlists nem solicita escopos de biblioteca/playlists.

## Telas

### spotify
**Rota:** `/` (painel no carrossel, `id: "spotify"`, título `"Spotify"`)

**O que aparece:**
- Cabeçalho discreto com título `"Spotify"`, logo oficial do Spotify, nome do dispositivo ativo (quando houver) e `SourceStatus`.
- Em reprodução ativa/pausada (paisagem 667 × 375 px): capa quadrada (1:1) limpa à esquerda; à direita, título da faixa, artista, álbum, barra de progresso não interativa com tempo atual/total, controles principais (Anterior, Tocar/Pausar, Próxima, Aleatório, Repetir) e controle de volume (`-`, percentual atual, `+`), todos com alvos ≥ 44 × 44 px.
- Nos estados não conectado, expirado, sem reprodução (`204`), não configurado, rate limit ou erro: mensagem de estado clara e ação única pertinente ("Conectar Spotify", "Reconectar Spotify", link "Abrir Spotify" ou "Tentar de novo").
- Banner discreto quando houver retorno OAuth (`?spotify=connected|cancelled|expired|error`).

**Ações:**
- Tocar em **Conectar Spotify** / **Reconectar Spotify** → navega para `/api/spotify/auth/start?origin=panel`.
- Tocar em **Anterior / Tocar / Pausar / Próxima / Aleatório / Repetir** → envia `POST /api/spotify/player/command` e atualiza o estado de forma controlada.
- Tocar em **Volume `-` / `+`** → envia `POST /api/spotify/player/command` com `volume` ajustado em ±5 pontos percentuais (0–100%).
- Tocar em **Abrir Spotify** (estado `idle`) → abre `https://open.spotify.com` em nova aba (`rel="noopener noreferrer"`).

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Conta conectada e fake Spotify respondendo faixa em reprodução (`is_playing: true`) | sim |
| desconectado | Sem tokens em `spotify_tokens` (`status: "disconnected"`) | sim |
| vazio | Conta conectada e `GET /me/player` retornando `204` (`status: "idle"`) | sim |
| erro | Fake Spotify respondendo `502` / `429` ou `403 spotify_unauthorized` | sim |
| carregando | Estado inicial antes da primeira resposta do `/api/spotify/player` | não — transição dura menos que a captura |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings` (seção "Integrações · Spotify" adicionada ao formulário/página de configurações existente)

**O que aparece:**
- Seção **Integrações** com o card do **Spotify** indicando o estado da conexão (Não configurado / Desconectado / Conectado).
- Quando desconectado: botão **"Conectar Spotify"** (`GET /api/spotify/auth/start?origin=settings`).
- Quando conectado: botão **"Desconectar Spotify"** que abre confirmação explícita inline ("Confirmar desconexão" e "Cancelar"), além de orientação e link para revogar na conta Spotify (`https://www.spotify.com/account/apps/`).
- Feedback distinto para `?spotify=connected|cancelled|expired|error`.

**Ações:**
- Tocar em **Conectar Spotify** → inicia OAuth com `origin=settings` e retorna para `/settings`.
- Tocar em **Desconectar Spotify** → exige confirmação explícita → chama `DELETE /api/spotify/auth` → remove tokens locais e exibe instrução de revogação no Spotify.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | `/settings` com seção Spotify visível (conectado/desconectado) — atualizar `e2e/telas/configuracoes.spec.ts` | sim |
| erro | Retorno `?spotify=error` ou `?spotify=expired` em `/settings` | não — estado transitório de retorno OAuth coberto em E2E |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | O início do OAuth (`GET /api/spotify/auth/start`) exige sessão skopia, valida `origin` contra lista restrita (`panel` \| `settings`), gera `state` aleatório + PKCE S256 ligados à sessão e `userId` com TTL de 10 min e nunca envia `SPOTIFY_CLIENT_SECRET` ao navegador. | unitário + e2e |
| CA2 | O callback (`GET /api/spotify/auth/callback`) exige sessão skopia, consome o `state` atomicamente (uso único), valida expiração e vínculo com `userId`/`sessionId`, rejeita `state` ausente/expirado/reutilizado, trata `access_denied` como cancelado, previne open redirect e redireciona ao destino de origem (`/` ou `/settings`) com estado distinto (`connected`, `cancelled`, `expired`, `error`). | unitário + db + e2e |
| CA3 | `access_token` e `refresh_token` são cifrados com AES-256-GCM usando `SPOTIFY_TOKEN_ENCRYPTION_KEY` (separada de `BETTER_AUTH_SECRET`) e nonce único de 12 bytes por operação; ausência/invalidade da chave retorna `503 spotify_not_configured` sem quebrar build/subida e sem expor tokens ou segredos em logs. | unitário + db |
| CA4 | A renovação concorrente entre requisições/abas usa trava no banco (`SELECT ... FOR UPDATE`), evita chamadas duplicadas a `/api/token`, preserva o `refresh_token` anterior quando omitido na resposta e converte `invalid_grant`/revogação em `403 spotify_unauthorized` limpando tokens inválidos. | unitário + db |
| CA5 | A desconexão em `/settings` exige confirmação explícita, remove os tokens locais em `spotify_tokens` via `DELETE /api/spotify/auth` e informa o link para revogar a autorização na conta Spotify. | unitário + e2e |
| CA6 | `GET /api/spotify/player` usa `GET /me/player` como fonte única, trata `204 No Content` como estado `idle` (não erro de auth), respeita `Retry-After` em `429`, traduz falhas segundo o ADR 0007 e a UI distingue todos os 9 estados previstos (não configurado, desconectado, expirado, sem reprodução com link "Abrir Spotify", pausado, ativo, dispositivo indisponível/restrito, `429`, `502`). | unitário + e2e |
| CA7 | Os controles (tocar, pausar, anterior, próxima, aleatório, repetir e volume em passos de 5% entre 0% e 100% com alvos ≥ 44 × 44 px, sem slider) respeitam `disallows`/`supports_volume`, tratam falhas (`404 NO_ACTIVE_DEVICE`, `403`, `429`, `502`, timeout) sem assumir efeito local e disparam atualização controlada pós-comando sem criar novo loop. | unitário + e2e |
| CA8 | O painel Spotify usa `refreshPolicies.spotifyNowPlaying` (5 s / 30 s, `cache: false`), exibe capa 1:1 sem sobreposição e atribuição oficial da marca Spotify, e suspende consultas automaticamente quando fora do painel ativo, em aba oculta ou em modo noturno. | unitário + e2e |
| CA9 | Casos adversariais E2E: (a) requisição sem sessão a `/api/spotify/*` retorna `401 unauthorized`; (b) tentativa de usar `state` ou alterar tokens de outro usuário é rejeitada (`403`/ignorado); (c) entrada inválida/maliciosa em `command`, `volume` ou `origin` retorna `400` sem efeito; (d) duplo envio no callback (replay do mesmo `state`) é rejeitado na segunda chamada; (e) volume fora de `[0, 100]` ou abuso de `429` respeita limites e `Retry-After`. | e2e |
| CA10 | Homologação real com conta Spotify Premium ativa em Development Mode (`http://127.0.0.1:3000/api/spotify/auth/callback`), validando fluxo OAuth real, leitura de `/me/player` e controles em dispositivo Spotify Connect antes do merge. | manual — exige conta Spotify Premium ativa e credenciais reais de Development Mode fora do CI |

## Fora de escopo
- Listagem, seleção e transferência entre dispositivos Spotify Connect (issue #40).
- Listagem e reprodução de playlists ou busca na biblioteca do Spotify (issue #40).
- Reprodução de áudio embutida no navegador (Web Playback SDK).
- Slider contínuo de volume.
- Alteração ou criação de arquivos da issue #41 (Mapa Windy).

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts` e migração em `drizzle/`: novas tabelas `spotify_tokens` e `spotify_oauth_states`.
- `src/lib/spotify/types.ts`: tipos compartilhados cliente/servidor (estados do player, comandos, erros, retorno OAuth), sem `import "server-only"`.
- `src/lib/spotify/config.ts`: leitura preguiçosa de `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `SPOTIFY_ACCOUNTS_URL` (padrão `https://accounts.spotify.com`) e `SPOTIFY_API_URL` (padrão `https://api.spotify.com`), com `import "server-only"`.
- `src/lib/spotify/crypto.ts`: cifra/decifra AES-256-GCM com nonce de 12 bytes (`v1:<iv>:<tag>:<cipher>`) e hash SHA-256 de `state`, com `import "server-only"`.
- `src/lib/spotify/store.ts`: operações Drizzle para `spotify_oauth_states` (criação e consumo atômico `DELETE ... RETURNING`) e `spotify_tokens` (leitura, upsert, lock `FOR UPDATE` para renovação concorrente, remoção), com `import "server-only"`.
- `src/lib/spotify/client.ts`: cliente HTTP servidor para Spotify Accounts (`/authorize`, `/api/token`) e Spotify Web API (`/v1/me/player` e endpoints de controle), tradução de erros (`SpotifyError`) e respeito a `Retry-After`, sem logs de tokens/segredos, com `import "server-only"`.
- `src/lib/spotify/fetch-spotify.ts` e `src/lib/spotify/source.ts`: fetcher do navegador (estendendo `UnauthorizedError` com `origin: "session" | "integration"` conforme ADR 0007) e `spotifySource = defineSource(...)` usando `refreshPolicies.spotifyNowPlaying` e `cache: false`.
- `src/app/api/spotify/auth/start/route.ts`, `src/app/api/spotify/auth/callback/route.ts`, `src/app/api/spotify/auth/route.ts` (`DELETE`), `src/app/api/spotify/player/route.ts` (`GET`), `src/app/api/spotify/player/command/route.ts` (`POST`).
- `src/components/spotify/spotify-panel.tsx`, `src/components/spotify/spotify-brand.tsx` e `src/components/spotify/spotify-settings-section.tsx`.
- `src/app/panels.tsx`: registrar painel `{ id: "spotify", title: "Spotify", content: <SpotifyPanel /> }`.
- `src/app/settings/page.tsx` e `src/app/settings/settings-form.tsx`: exibir seção "Integrações · Spotify" com estado atual da conexão.
- `.env.example` e `compose.yaml`: documentar `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `SPOTIFY_ACCOUNTS_URL` e `SPOTIFY_API_URL` (sem valores reais).
- `e2e/fake-spotify.ts`, `e2e/spotify.spec.ts` e `e2e/telas/spotify.spec.ts` (capturas para `make screenshots`), além de atualização de `e2e/telas/configuracoes.spec.ts` se necessário.
- **Sobreposição com #41 (Mapa Windy):** `src/app/panels.tsx`, `src/app/page.test.tsx`, `e2e/carousel.spec.ts` e `e2e/preferences.spec.ts` assumem hoje a lista fixa de 5 painéis; na implementação da #39 esses testes devem ser atualizados apenas para incluir `"Spotify"` (sem tocar em nada da #41).

**Dados:**
- `spotify_tokens`: `user_id` (PK, FK `user.id` cascade), `access_token_enc` (`text`), `refresh_token_enc` (`text`), `expires_at` (`timestamp with time zone`), `scope` (`text`), `updated_at` (`timestamp with time zone`).
- `spotify_oauth_states`: `state_hash` (PK, `text`), `user_id` (FK `user.id` cascade), `session_id` (`text`), `origin` (`text`: `"panel" | "settings"`), `code_verifier_enc` (`text`), `expires_at` (`timestamp with time zone`), `created_at` (`timestamp with time zone`).

**Interfaces:**
- `GET /api/spotify/auth/start?origin=panel|settings` → `302` para Spotify Accounts (ou destino interno com `?spotify=not_configured`).
- `GET /api/spotify/auth/callback?code=...&state=...` → `302` para `/?panel=spotify&spotify=...` ou `/settings?spotify=...`.
- `DELETE /api/spotify/auth` → `200 { disconnected: true }` ou `401`.
- `GET /api/spotify/player` → `200 SpotifyPlayerSnapshot` (`disconnected` | `idle` | `playing` | `paused`) ou `401`/`403`/`429`/`502`/`503` com `Cache-Control: no-store`.
- `POST /api/spotify/player/command` → entrada `{ action, state?, percent? }`; saída `200 { ok: true }` ou `400`/`401`/`403`/`404` (`no_active_device`)/`429`/`502`/`503`.

**Decisões:**
- **Fluxo OAuth no servidor (recomendação da triagem):** usar Authorization Code Flow com `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` mais PKCE S256 no servidor — preserva segredos e tokens fora do navegador (ADR 0006). Alternativa descartada: PKCE puro no navegador (exporia tokens no cliente).
- **Armazenamento cifrado no PostgreSQL (recomendação da triagem):** persistir tokens cifrados em AES-256-GCM com `SPOTIFY_TOKEN_ENCRYPTION_KEY` dedicada (separada de `BETTER_AUTH_SECRET`) e nonce de 12 bytes único — garante confidencialidade, integridade e independência da chave de sessão (ADR 0002, ADR 0006). Alternativa descartada: tokens em cookie ou `.env`.
- **Estado OAuth no banco com consumo atômico:** usar tabela `spotify_oauth_states` com `DELETE ... RETURNING` em vez de apenas cookie — garante uso único real contra replay e concorrência. Alternativa descartada: cookie `HttpOnly` sozinho (vulnerável a replay antes de expirar).
- **Escopos mínimos (recomendação da triagem):** solicitar apenas `user-read-playback-state`, `user-read-currently-playing` e `user-modify-playback-state` — atende leitura e controles sem antecipar escopos da #40. Alternativa descartada: incluir escopos de playlists/biblioteca agora.
- **Runtime e cache (recomendação da triagem):** reutilizar `defineSource`, `useSource` e `SourceStatus` com `refreshPolicies.spotifyNowPlaying` (5 s / 30 s) e `cache: false` — suspende polling automaticamente fora do painel ativo, em aba oculta e no modo noturno (ADR 0004). Alternativa descartada: `setInterval` próprio no componente.
- **Contrato de erros (recomendação da triagem):** seguir ADR 0007 (`401`, `403 spotify_unauthorized`, `429 spotify_rate_limited`, `502 spotify_unavailable`/`spotify_invalid_response`, `503 spotify_not_configured`), sem retentativa automática no servidor. Alternativa descartada: repassar respostas brutas do Spotify ao navegador.
- **Sem Web Playback SDK (recomendação da triagem):** operar apenas via Spotify Connect remoto — mantém o foco em painel de mesa leve sem player embutido. Alternativa descartada: embutir player de áudio no navegador.

**Fontes da documentação:**
- `next` `16.4.6` — `node_modules/next/dist/docs/01-app/` (Route Handlers, `NextResponse`, `redirect`).
- `drizzle-orm` `0.45.4` — não verificada (doc local ausente; usado padrão já adotado em `src/db/schema.ts` e `src/lib/productivity/store.ts`).
- `node:crypto` (Node >= 26) — não verificada em doc local; API padrão `createCipheriv`/`createDecipheriv("aes-256-gcm")` e `randomBytes`.
- Spotify Web API / OAuth 2.0 (`Authorization Code Flow`, `GET /me/player`, controles Spotify Connect, Development Mode) — não verificada (conhecimento do modelo + pré-condição de homologação real no CA10).
- `gh 2.106.0` — `gh issue view --help`.

**ADR:** nenhum (segue ADRs 0002, 0004, 0006 e 0007 existentes).

## Testes
- **Unitários e DB (`make test`):**
  - `src/lib/spotify/crypto.test.ts`: cifra/decifra AES-256-GCM, unicidade de nonce, rejeição de chave ausente/inválida/alterada e ausência de segredos em erros.
  - `src/lib/spotify/store.db.test.ts`: consumo atômico único de `spotify_oauth_states`, validação de expiração e `userId`/`sessionId`, lock concorrente `FOR UPDATE` na renovação sem dupla chamada a `/api/token`, preservação de `refresh_token` omitido e limpeza em `invalid_grant`.
  - `src/lib/spotify/client.test.ts`: troca de código, renovação, mapeamento de `204` em `idle`, `429` com `Retry-After`, `404 NO_ACTIVE_DEVICE`, `401`/`403` e `502`.
  - `src/components/spotify/spotify-panel.test.tsx`: renderização dos 9 estados, capa 1:1 sem sobreposição, volume ±5% (0–100%), alvos ≥ 44 px, desabilitação por `disallows`/`supports_volume` e suspensão de polling fora do painel ativo.
- **Ponta a ponta (`make e2e` e `make screenshots`):**
  - `e2e/fake-spotify.ts` + `e2e/spotify.spec.ts`: fluxo OAuth completo (sucesso, cancelado, expirado, erro, replay do mesmo `state`, sessão ausente, `origin` inválido), desconexão com confirmação em `/settings`, exibição dos estados do painel, comandos de reprodução/volume, tratamento de `NO_ACTIVE_DEVICE` e `429`, e suspensão de polling fora do painel/modo noturno.
  - `e2e/telas/spotify.spec.ts`: gera pares de screenshots `spotify--<estado>--celular.png` e `spotify--<estado>--computador.png` via `make screenshots`.

## Passos de produção
- Criar/configurar o app no Spotify Developer Dashboard em Development Mode (com usuário na allowlist e conta Spotify Premium ativa) e registrar o Redirect URI em HTTPS (`https://<domínio>/api/spotify/auth/callback`).
- Gerar `SPOTIFY_TOKEN_ENCRYPTION_KEY` (32 bytes aleatórios, ex.: `openssl rand -base64 32`) separada de `BETTER_AUTH_SECRET` e configurar `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` e `SPOTIFY_TOKEN_ENCRYPTION_KEY` nos secrets do deploy.
- Executar a migração Drizzle (`drizzle/`) antes de subir a nova versão da aplicação.

## Riscos e dúvidas
- **Homologação real pendente:** a disponibilidade de conta Spotify Premium ativa e credenciais reais de Development Mode permanece como pré-condição para a homologação real (CA10) antes do merge, ainda não confirmada/realizada.
- **Concorrência com a #41 (Mapa Windy):** ambas alteram `src/app/panels.tsx` e afetam testes com contagem fixa de 5 painéis; na entrega, coordenar a resolução de conflitos em `src/app/panels.tsx` e nos testes de contagem sem tocar em arquivos da #41.

## Histórico
- 2026-12-02: criação.
