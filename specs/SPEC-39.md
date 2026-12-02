# SPEC-39: Spotify: OAuth do usuário, tocando agora e controles

**Issue:** #39 · **PRD:** F8, F11 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** rascunho · **Atualizada em:** 2026-12-02

## Contexto
O painel Spotify (F8 do PRD) permite acompanhar a faixa em reprodução e controlar a música com um ou dois toques no painel de mesa (667 × 375 px em paisagem), operando remotamente via Spotify Connect sem reproduzir áudio no navegador. Seguindo o [ADR 0006](docs/adr/0006-integracoes-externas-no-servidor.md), o [ADR 0007](docs/adr/0007-respostas-dos-route-handlers-de-integracao.md) e o [ADR 0004](docs/adr/0004-runtime-de-atualizacao-no-navegador.md), toda a comunicação OAuth e de Web API ocorre no servidor com tokens cifrados no PostgreSQL, enquanto o painel no navegador reutiliza o runtime de atualização por fonte a cada 5 s apenas quando visível.

## Objetivo
Ao concluir esta issue, o usuário autenticado no skopia consegue conectar e desconectar sua conta Spotify via OAuth no servidor, visualizar o estado completo do "Tocando agora" a cada 5 s apenas com o painel ativo e visível, e operar os controles remotos de reprodução (tocar, pausar, anterior, próxima, aleatório, repetir e volume em passos de 5%).

## Comportamento esperado

### 1. Contrato HTTP determinístico e proteção dos endpoints (A1, A4)
1. **Ausência de sessão skopia (`src/proxy.ts` + `requireSession()`):**
   - **Endpoints de API JSON** (`GET /api/spotify/player`, `POST /api/spotify/player/command`, `DELETE /api/spotify/auth`): respondem **sempre** `401` `{ "error": "unauthorized" }` com `Cache-Control: no-store`.
   - **Endpoints de navegação OAuth** (`GET /api/spotify/auth/start`, `GET /api/spotify/auth/callback`): redirecionam **sempre** (`302`) para `/login` com `Cache-Control: no-store`.
2. **Proteção CSRF adicional (`requireSession()` não basta sozinho):**
   - `POST /api/spotify/player/command` e `DELETE /api/spotify/auth`: exigem `Content-Type: application/json` (no `POST`) e validam `Origin` (ou, se ausente, `Referer` + `Sec-Fetch-Site: same-origin`) contra a origem do servidor (`BETTER_AUTH_URL` / `request.nextUrl.origin`). Origem ausente ou não autorizada responde `403` `{ "error": "forbidden_origin" }` (`Cache-Control: no-store`), sem chamadas externas nem alterações no banco.
   - `GET /api/spotify/auth/start`: rejeita `Sec-Fetch-Site: cross-site` com `403` `{ "error": "forbidden_origin" }` (`Cache-Control: no-store`); quando `Sec-Fetch-Site === "same-origin"`, exige `Referer` da mesma origem.
3. **Headers obrigatórios nos fluxos OAuth e API:**
   - Todas as respostas de `/api/spotify/*` incluem `Cache-Control: no-store`.
   - Os redirects de `/api/spotify/auth/start` e `/api/spotify/auth/callback` incluem `Referrer-Policy: no-referrer`.

### 2. Fluxo OAuth, consumo atômico de `state` e prevenção de open redirect (A1, A2, A8)
1. **Início da conexão (`GET /api/spotify/auth/start`):**
   - Parâmetro `origin`: se ausente (não enviado na query), assume `"panel"` (`/?panel=spotify`); aceita estritamente `"panel"` ou `"settings"`. Qualquer outro valor (incluindo string vazia `?origin=`, URL externa ou path arbitrário) responde **`400` `{ "error": "invalid_request" }`** com `Cache-Control: no-store`, **sem** redirect e **sem** criar registro em `spotify_oauth_states`.
   - Se a configuração Spotify estiver ausente ou inválida (inclusive `SPOTIFY_REDIRECT_URI` inválido), redireciona (`302`) para o destino interno resolvido (`/?panel=spotify&spotify=not_configured` ou `/settings?spotify=not_configured`).
   - Remove estados expirados (`DELETE FROM spotify_oauth_states WHERE expires_at <= now()`).
   - Gera `state` aleatório de 32 bytes (`crypto.randomBytes(32).toString("base64url")`) e `code_verifier` PKCE S256 (`code_challenge = base64url(sha256(code_verifier))`), gravando o hash SHA-256 do `state`, `userId`, `sessionId` (ID da sessão Better Auth), `origin`, `codeVerifierEnc` (cifrado) e `expiresAt` (TTL de **10 minutos**) em `spotify_oauth_states`.
   - Redireciona (`302`) para `<SPOTIFY_ACCOUNTS_URL>/authorize` com `response_type=code`, `client_id`, `scope="user-read-playback-state user-read-currently-playing user-modify-playback-state"`, `redirect_uri`, `state` e, conforme decisão do mantenedor sobre o contrato oficial (ver seção **Decisões** e **Riscos**), parâmetros de PKCE S256 (`code_challenge`, `code_challenge_method=S256`).
2. **Callback (`GET /api/spotify/auth/callback`):**
   - Lê `state`, `code` e `error` da query string. Se `state` estiver ausente ou vazio, redireciona (`302`) para `/?panel=spotify&spotify=error`.
   - Consome o `state` **atomicamente vinculado ao usuário e à sessão atual** em uma única operação:
     `DELETE FROM spotify_oauth_states WHERE state_hash = $1 AND user_id = $2 AND session_id = $3 RETURNING *`
   - **Isolamento entre sessões:** se outra sessão ou outro usuário tentar usar o `state` legítimo, a cláusula `WHERE` não casa, o `state` legítimo **não** é consumido, nenhum token é gravado e a requisição estranha é redirecionada para `/?panel=spotify&spotify=expired`.
   - **Replay / callback duplicado:** como o primeiro callback remove o registro atomicamente, qualquer chamada subsequente com o mesmo `state` não encontra registro e redireciona para `/?panel=spotify&spotify=expired` sem chamar `/api/token`.
   - **Expiração:** se o registro retornado tiver `expiresAt <= now`, redireciona para o destino mapeado de `row.origin` (`/?panel=spotify` ou `/settings`) com `?spotify=expired`.
   - **Cancelamento / erro do provedor:** se `error=access_denied`, redireciona para o destino mapeado com `?spotify=cancelled`. Se houver outro `error` ou `code` ausente, redireciona com `?spotify=error`.
   - **Troca de código por tokens (`POST <SPOTIFY_ACCOUNTS_URL>/api/token`):** usa `redirect: "manual"` e timeout de **5.000 ms**. Em falha na troca ou resposta inválida, redireciona para o destino mapeado com `?spotify=error`.
   - **Persistência da conexão:** gera um novo `connectionId` (UUID v4), cifra `access_token` e `refresh_token` com AES-256-GCM (nonce único de 12 bytes por valor), faz upsert em `spotify_tokens` para `session.user.id` (zerando `rateLimitedUntil = null`) e redireciona (`302`) para o destino mapeado (`/?panel=spotify&spotify=connected` ou `/settings?spotify=connected`).
3. **Desconexão explícita (`/settings`):**
   - Disponível exclusivamente na seção "Integrações" de `/settings`, com confirmação explícita ("Desconectar Spotify" → "Confirmar desconexão" / "Cancelar").
   - Ao confirmar, `DELETE /api/spotify/auth` remove a linha de `spotify_tokens` do usuário no PostgreSQL, retorna `200 { "disconnected": true }` e a UI exibe instrução e link para revogar o acesso diretamente na conta Spotify (`https://www.spotify.com/account/apps/`).

### 3. Armazenamento cifrado, comportamento da chave e sigilo em logs (A4)
- A tabela `spotify_tokens` persiste `connectionId`, `accessTokenEnc`, `refreshTokenEnc`, `expiresAt`, `scope`, `rateLimitedUntil` e `updatedAt` por `userId` (`user.id`).
- Cifra simétrica **AES-256-GCM** (`node:crypto`):
  - Chave dedicada em `SPOTIFY_TOKEN_ENCRYPTION_KEY` (32 bytes em base64 ou 64 caracteres hex), **estritamente separada de `BETTER_AUTH_SECRET`** (sem fallback).
  - Cada operação de cifra gera um **nonce/IV criptográfico único de 12 bytes** (`crypto.randomBytes(12)`), armazenado como `v1:<iv_b64>:<authTag_b64>:<ciphertext_b64>`.
- **Ausência, invalidade ou alteração da chave:**
  - Sem `SPOTIFY_TOKEN_ENCRYPTION_KEY` válida (≠ 32 bytes), o app sobe e `next build` passa (ADR 0006), mas endpoints `/api/spotify/*` respondem `503 { "error": "spotify_not_configured" }` (ou redirect `?spotify=not_configured` em `start`).
  - Se a chave for alterada com tokens já gravados, a falha de verificação do `authTag` na decifração é tratada de forma segura sem vazar dados em logs: invalida/remove o registro ilegível daquela geração e responde `403 { "error": "spotify_unauthorized" }` para o usuário reconectar.
- **Sigilo:** `access_token`, `refresh_token`, `client_secret`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `code`, `code_verifier`, `state` e corpos brutos de erro do Spotify **nunca** aparecem em respostas HTTP, logs de aplicação, URLs persistidas ou mensagens de erro.

### 4. Concorrência entre renovação, callback e desconexão (A3)
- **Identidade de geração (`connectionId`):** cada nova conexão OAuth gravada pelo callback atribui um novo `connectionId` (UUID v4).
- **Renovação concorrente segura:**
  1. Antes de consultar a Web API, uma transação curta com `SET LOCAL lock_timeout = '3000ms'` e `SELECT ... FROM spotify_tokens WHERE user_id = $1 FOR UPDATE` lê a geração atual (`expectedConnectionId`) e verifica `expiresAt > now + 60_000`.
  2. Se precisar renovar, o servidor deduplica em memória por `(userId, expectedConnectionId)` (single-flight) e **não** mantém a trava do banco aberta durante a chamada HTTP externa a `/api/token` (timeout de **5.000 ms**).
  3. Ao concluir a chamada a `/api/token`, abre transação curta com `SET LOCAL lock_timeout = '3000ms'` e `SELECT ... FOR UPDATE`:
     - **Se a linha foi removida** (desconexão explícita ocorreu durante o refresh em voo): **não** reinsere nem restaura a conexão; descarta o resultado e responde `200 { "status": "disconnected" }` (ou `403 { "error": "spotify_unauthorized" }` em comando).
     - **Se `row.connectionId !== expectedConnectionId`** (nova conexão OAuth concluída durante o refresh atrasado): **descarta** o resultado antigo (tanto sucesso quanto falha `invalid_grant`), preservando integralmente os tokens da conexão mais recente.
     - **Se `row.connectionId === expectedConnectionId`**: atualiza `accessTokenEnc`, `expiresAt` e `refreshTokenEnc` (preservando o `refresh_token` anterior cifrado com novo nonce caso a resposta do Spotify omita `refresh_token`); em `invalid_grant` / `401`, executa `DELETE FROM spotify_tokens WHERE user_id = $1 AND connection_id = $2` e responde `403 { "error": "spotify_unauthorized" }`.

### 5. Segurança das origens externas e validação de Redirect URI (A7)
- **Origens externas em produção (`NODE_ENV === "production"`):**
  - `SPOTIFY_ACCOUNTS_URL` aceita apenas `https://accounts.spotify.com` (padrão quando omitida) e `SPOTIFY_API_URL` aceita apenas `https://api.spotify.com` (padrão quando omitida). Qualquer outro valor em produção resulta em configuração inválida (`503 spotify_not_configured`), sem enviar credenciais ou tokens.
  - Endpoints alternativos (`http://127.0.0.1:<porta>`) são aceitos **somente** fora de produção (`NODE_ENV !== "production"`) para o servidor fake de testes.
  - Toda requisição HTTP externa usa `redirect: "manual"` e `AbortSignal.timeout(5_000)`: qualquer `3xx` externo é tratado como erro (`502 spotify_unavailable`), impedindo vazamento de credenciais ou tokens por redirecionamento.
- **Validação de `SPOTIFY_REDIRECT_URI`:**
  - Em produção: exige URL `https://` válida, sem usuário/senha nem fragmento `#`.
  - Fora de produção: exige URL `https://` ou `http://127.0.0.1:<porta>/...` / `http://[::1]:<porta>/...` (rejeitando `localhost`, conforme regra oficial do Spotify).

### 6. Rate limits, efeitos indeterminados, estados e volume (A5, A6)
- **Rate limit (`Retry-After`) compartilhado entre abas, leituras e comandos:**
  - Ao receber HTTP `429` do Spotify, lê `Retry-After` (inteiro em segundos; se ausente, inválido ou `<= 0`, aplica fallback de **30 segundos**).
  - Grava `rateLimitedUntil = now + retryAfterSeconds * 1000` em `spotify_tokens` para o `userId`.
  - Enquanto `now < rateLimitedUntil`, **nenhuma** consulta periódica, atualização manual (`GET /api/spotify/player`) ou comando (`POST /api/spotify/player/command`) chama a API do Spotify: responde imediatamente `429` `{ "error": "spotify_rate_limited", "retryAfterSeconds": <restante> }` com cabeçalho `Retry-After: <restante>` e `Cache-Control: no-store`.
- **Comandos e efeitos indeterminados (`POST /api/spotify/player/command`):**
  - Ações: `play`, `pause`, `next`, `previous`, `shuffle` (`state: boolean`), `repeat` (`state: "track" | "context" | "off"`), `volume` (`percent`: **qualquer inteiro de `0` a `100`**, sem exigir múltiplo de 5).
  - Botões de volume `-` e `+` na UI calculam `Math.max(0, current - 5)` e `Math.min(100, current + 5)` (ex.: `63% + 5 = 68%`, `63% - 5 = 58%`, `98% + 5 = 100%`, `2% - 5 = 0%`), com valor visível, alvos ≥ 44 × 44 px e **sem** slider contínuo.
  - **Comandos simultâneos e sem estado otimista permanente:** enquanto um comando estiver em voo, os controles ficam desabilitados/bloqueados para novo envio até a resposta, sem aplicar valor otimista permanente na UI.
  - **Efeitos indeterminados:** em timeout (5.000 ms), erro de rede, `404 NO_ACTIVE_DEVICE`, `403`, `429` ou `502`, **nunca** repetir automaticamente `next`, `previous` ou qualquer comando; exibir aviso adequado e aguardar observação do estado externo (`GET /me/player`, respeitando `rateLimitedUntil`) antes de sugerir nova ação, sem loops adicionais.
  - Após comando `200`, dispara uma única leitura controlada via `runtime.refresh(spotifySource)` (~300 ms), sem criar timers paralelos.
- **9 estados distintos na UI** (a partir de `GET /me/player` como fonte única):
  1. **Spotify não configurado** (`503 spotify_not_configured`)
  2. **Conta não conectada** (`200 { status: "disconnected" }`, botão "Conectar Spotify")
  3. **Autorização expirada** (`403 spotify_unauthorized`, botão "Reconectar Spotify")
  4. **Sem reprodução disponível** (`GET /me/player` → `204 No Content` → `200 { status: "idle" }`; não é erro de auth; orienta iniciar reprodução e oferece link "Abrir Spotify" `https://open.spotify.com`)
  5. **Reprodução pausada** (`200 { status: "paused" }`)
  6. **Reprodução ativa** (`200 { status: "playing" }`)
  7. **Dispositivo indisponível ou restrito** (`404 NO_ACTIVE_DEVICE`, `403` de restrição/Premium, `actions.disallows` ou `supports_volume === false` desabilitando controles não suportados)
  8. **Limitação de requisições** (`429 spotify_rate_limited`)
  9. **Serviço temporariamente indisponível** (`502 spotify_unavailable` / `spotify_invalid_response`, com "Tentar de novo")

### 7. Suspensão de polling, atribuição visual e fronteira com a #40
- `spotifySource` usa `defineSource` com `refreshPolicies.spotifyNowPlaying` (5 s / velho em 30 s) e `cache: false`, suspendendo polling automaticamente quando o painel não é o ativo (`PanelScope`), quando a aba está oculta (`visibilitychange`) ou quando o modo noturno está ativo (`NightModePause`).
- Atribuição oficial Spotify: logo oficial do Spotify, link direto nos metadados (faixa/álbum/artista) para a URL oficial do item no Spotify (`external_urls.spotify`), capa 1:1 sem cortes nem sobreposição de textos/controles/marcas, e sem reprodução de áudio no navegador.
- Fronteira com a #40: sem listagem/seleção/transferência de dispositivos, sem playlists/biblioteca e sem escopos adicionais.

## Telas

### spotify
**Rota:** `/` (painel no carrossel, `id: "spotify"`, título `"Spotify"`)

**O que aparece:**
- Em 667 × 375 px (paisagem) e 390 × 844 px: cabeçalho com `"Spotify"`, logo oficial do Spotify, dispositivo ativo e `SourceStatus`; capa 1:1 limpa sem sobreposição; faixa/artista/álbum com link para o Spotify; barra de progresso; controles (Anterior, Tocar/Pausar, Próxima, Aleatório, Repetir) e volume (`-`, `%`, `+`) com alvos ≥ 44 × 44 px.
- Nos estados desconectado, expirado, sem reprodução (`idle`), não configurado, rate limit (`429`) ou erro (`502`): mensagem clara e ação única pertinente.
- Banner de retorno OAuth (`?spotify=connected|cancelled|expired|error|not_configured`).

**Ações:**
- **Conectar Spotify** / **Reconectar Spotify** → `/api/spotify/auth/start?origin=panel`.
- **Controles e Volume `-`/`+`** → `POST /api/spotify/player/command`.
- **Abrir Spotify** (`idle`) → `https://open.spotify.com` em nova aba (`rel="noopener noreferrer"`).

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
**Rota:** `/settings` (seção "Integrações · Spotify" na página de configurações)

**O que aparece:**
- Card Spotify com estado (Não configurado / Desconectado / Conectado), botão **"Conectar Spotify"** (`origin=settings`) quando desconectado, ou **"Desconectar Spotify"** com confirmação explícita ("Confirmar desconexão" / "Cancelar") e link de revogação (`https://www.spotify.com/account/apps/`) quando conectado.
- Feedback para retorno `?spotify=connected|cancelled|expired|error|not_configured`.

**Ações:**
- **Conectar Spotify** → `/api/spotify/auth/start?origin=settings` (retorna a `/settings`).
- **Desconectar Spotify** → confirmação explícita → `DELETE /api/spotify/auth`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | `/settings` com seção Spotify visível — atualizar `e2e/telas/configuracoes.spec.ts` | sim |
| erro | Retorno `?spotify=error` ou `?spotify=expired` em `/settings` | não — transitório, coberto em E2E |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `GET /api/spotify/auth/start` redireciona para `/login` quando sem sessão, rejeita `Sec-Fetch-Site: cross-site` (`403 forbidden_origin`), assume `origin=panel` quando ausente, rejeita `origin` inválido com `400 invalid_request` sem criar `state`, gera `state` aleatório (TTL 10 min) ligado a `userId`/`sessionId` e não expõe segredos. | unitário + e2e |
| CA2 | `GET /api/spotify/auth/callback` redireciona para `/login` quando sem sessão, consome `state` atomicamente via `DELETE ... WHERE state_hash AND user_id AND session_id`, preserva `state` legítimo se outra sessão tentar usá-lo, rejeita replay/duplo envio e expiração (`?spotify=expired`), trata `access_denied` (`?spotify=cancelled`), previne open redirect e retorna à tela de origem (`/?panel=spotify` ou `/settings`) com `Cache-Control: no-store` e `Referrer-Policy: no-referrer`. | unitário + db + e2e |
| CA3 | `access_token` e `refresh_token` são cifrados com AES-256-GCM usando `SPOTIFY_TOKEN_ENCRYPTION_KEY` (separada de `BETTER_AUTH_SECRET`) e nonce único de 12 bytes; ausência/invalidade da chave retorna `503 spotify_not_configured`; alteração da chave com tokens existentes falha na decifração sem vazar segredos em logs e responde `403 spotify_unauthorized`. | unitário + db |
| CA4 | Renovação concorrente usa `SELECT ... FOR UPDATE` (`lock_timeout` 3 s) + single-flight por `(userId, connectionId)`, preserva `refresh_token` omitido, não restaura conexão removida por desconexão em voo, não permite que falha `invalid_grant` de geração antiga apague conexão mais recente e limpa/responde `403 spotify_unauthorized` em `invalid_grant` da geração atual. | unitário + db |
| CA5 | `POST /api/spotify/player/command` e `DELETE /api/spotify/auth` respondem `401 unauthorized` sem sessão, rejeitam `Origin`/CSRF inválido com `403 forbidden_origin` sem efeitos externos, e a desconexão em `/settings` exige confirmação explícita antes de remover tokens e informar revogação no Spotify. | unitário + e2e |
| CA6 | `GET /api/spotify/player` usa `GET /me/player` como fonte única, trata `204` como `idle` (não erro de auth) com link "Abrir Spotify", persiste `rateLimitedUntil` em `429` (respeitando `Retry-After` ou fallback 30 s entre abas, leituras manuais e comandos) e a UI distingue todos os 9 estados previstos. | unitário + db + e2e |
| CA7 | `POST /api/spotify/player/command` aceita `volume` inteiro `0..100` (sem exigir múltiplo de 5); botões `-`/`+` calculam `±5` com clamp `[0, 100]` (ex.: `63→68`, `63→58`, `98→100`, `2→0`), alvos ≥ 44 × 44 px, sem slider; comandos bloqueiam reenvio simultâneo sem estado otimista permanente, nunca repetem `next`/`previous` após timeout/erro/efeito indeterminado e observam o estado externo de forma controlada. | unitário + e2e |
| CA8 | Painel usa `refreshPolicies.spotifyNowPlaying` (5 s / 30 s, `cache: false`), exibe capa 1:1 sem sobreposição, atribuição oficial Spotify com link de metadados, funciona em 667 × 375 px e 390 × 844 px, respeita preferências de painel oculto/reordenado e suspende polling fora do painel ativo, em aba oculta e em modo noturno. | unitário + e2e |
| CA9 | Origens externas (`SPOTIFY_ACCOUNTS_URL`, `SPOTIFY_API_URL`) são restritas às URLs oficiais em produção, `redirect: "manual"` impede encaminhamento de credenciais em `3xx`, `SPOTIFY_REDIRECT_URI` rejeita `localhost` e URLs inseguras, sem escopos/funcionalidades da #40; casos adversariais E2E cobrem sem sessão, outra sessão/usuário, entradas inválidas/maliciosas, replay/duplo envio e limites/rate limit; capturas geradas via `make screenshots`. | unitário + e2e + screenshots |
| CA10 | Homologação real com conta Spotify Premium ativa em Development Mode (`http://127.0.0.1:3000/api/spotify/auth/callback`), validando fluxo OAuth real, leitura de `/me/player` e controles em dispositivo Spotify Connect antes do merge (conta Premium ainda pendente de confirmação do mantenedor). | manual — exige conta Spotify Premium ativa e credenciais reais de Development Mode fora do CI |

## Fora de escopo
- Listagem, seleção e transferência entre dispositivos Spotify Connect (issue #40).
- Listagem e reprodução de playlists ou busca na biblioteca do Spotify (issue #40).
- Reprodução de áudio embutida no navegador (Web Playback SDK).
- Slider contínuo de volume.
- Alteração ou criação de arquivos da issue #41 (Mapa Windy).

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts` e migração em `drizzle/`: tabelas `spotify_tokens` (com `connection_id` e `rate_limited_until`) e `spotify_oauth_states`.
- `src/lib/spotify/types.ts`, `config.ts`, `crypto.ts`, `store.ts`, `client.ts`, `fetch-spotify.ts`, `source.ts`, `origin.ts` (validação de `Origin`/`Sec-Fetch-Site` e `origin` permitido).
- `src/app/api/spotify/auth/start/route.ts`, `callback/route.ts`, `route.ts` (`DELETE`), `player/route.ts` (`GET`), `player/command/route.ts` (`POST`).
- `src/components/spotify/spotify-panel.tsx`, `spotify-brand.tsx`, `spotify-settings-section.tsx`.
- `src/app/panels.tsx`, `src/app/settings/page.tsx`, `src/app/settings/settings-form.tsx`, `.env.example`, `compose.yaml`.
- `e2e/fake-spotify.ts`, `e2e/spotify.spec.ts`, `e2e/telas/spotify.spec.ts`, `e2e/telas/configuracoes.spec.ts`.
- **Sobreposição com #41 (Mapa Windy):** `src/app/panels.tsx`, `src/app/page.test.tsx`, `e2e/carousel.spec.ts` e `e2e/preferences.spec.ts` assumem 5 painéis fixos; na #39 atualizar apenas para incluir `"Spotify"` sem tocar em arquivos da #41.

**Dados:**
- `spotify_tokens`: `user_id` (PK, FK `user.id` cascade), `connection_id` (`text` NOT NULL), `access_token_enc` (`text` NOT NULL), `refresh_token_enc` (`text` NOT NULL), `expires_at` (`timestamp with time zone` NOT NULL), `scope` (`text` NOT NULL), `rate_limited_until` (`timestamp with time zone`), `updated_at` (`timestamp with time zone` NOT NULL).
- `spotify_oauth_states`: `state_hash` (PK, `text`), `user_id` (`text` FK `user.id` cascade), `session_id` (`text` NOT NULL), `origin` (`text` NOT NULL), `code_verifier_enc` (`text` NOT NULL), `expires_at` (`timestamp with time zone` NOT NULL), `created_at` (`timestamp with time zone` NOT NULL).

**Interfaces:**
- `GET /api/spotify/auth/start?origin=panel|settings` → `302` Spotify / `/login` / destino com `?spotify=not_configured` ou `400`/`403`.
- `GET /api/spotify/auth/callback?code=...&state=...` → `302` `/login` ou `/?panel=spotify&spotify=...` / `/settings?spotify=...`.
- `DELETE /api/spotify/auth` → `200 { disconnected: true }` ou `401`/`403`.
- `GET /api/spotify/player` → `200 SpotifyPlayerSnapshot` ou `401`/`403`/`429`/`502`/`503`.
- `POST /api/spotify/player/command` → `{ action, state?, percent? }` (`percent` inteiro `0..100`) → `200 { ok: true }` ou `400`/`401`/`403`/`404`/`429`/`502`/`503`.

**Decisões:**
- **Fluxo OAuth no servidor e avaliação oficial de PKCE S256 (requer confirmação do mantenedor — ver Riscos):** a documentação oficial do Spotify separa **Authorization Code Flow** (servidor confidencial com `Authorization: Basic base64(client_id:client_secret)` em `/api/token`, sem `code_verifier`) de **Authorization Code Flow with PKCE** (cliente público com `client_id` + `code_verifier`, sem `client_secret`). Combinar `Authorization: Basic` (`client_secret`) com `code_verifier` não é documentado pelo Spotify e pode causar `400 invalid_request`/`invalid_client`. Como A2 pede preservar PKCE S256 e a triagem/ADR 0006 preveem `SPOTIFY_CLIENT_ID` + `SPOTIFY_CLIENT_SECRET`, escala-se ao mantenedor a escolha normativa entre: (Op. 1 recomendada para servidor) Authorization Code Flow com `client_secret` sem `code_verifier`, ou (Op. 2) Authorization Code Flow with PKCE S256 sem `client_secret` em `/api/token`. Alternativa descartada: PKCE no navegador.
- **Estado OAuth atômico e vinculado à sessão:** `DELETE ... WHERE state_hash AND user_id AND session_id RETURNING *` garante uso único sem que sessão alheia consuma o `state` legítimo. Alternativa descartada: cookie `HttpOnly` isolado.
- **Geração de conexão (`connection_id`):** evita que refresh/erro atrasado restaure conexão desconectada ou apague conexão mais nova. Alternativa descartada: manter trava longa do banco durante chamada HTTP.
- **Rate limit persistido em `spotify_tokens.rate_limited_until`:** garante respeito compartilhado a `Retry-After` entre abas, leituras manuais e comandos. Alternativa descartada: backoff só em memória no cliente.
- **Cifra, escopos mínimos, runtime ADR 0004, erros ADR 0007 e sem Web Playback SDK:** mantidos conforme recomendações da triagem.

**Fontes da documentação:**
- Spotify Web API — Authorization Code Flow (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/tutorials/code-flow`
- Spotify Web API — Authorization Code Flow with PKCE (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow`
- Spotify Web API — Redirect URIs (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/redirect_uri`
- Spotify Web API — Quota Modes / Development Mode (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/quota-modes`
- Spotify Web API — Get Playback State (`GET /v1/me/player`), `204`, `429` & `Retry-After` (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/reference/get-information-about-the-users-current-playback` e `https://developer.spotify.com/documentation/web-api/concepts/rate-limits`
- Spotify Web API — Design & Branding Guidelines (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/design-guidelines`
- Next.js `16.4.6` — doc local `node_modules/next/dist/docs/01-app/` (Route Handlers, `NextResponse`, `redirect`).
- Node.js `>=26 <27` (`node:crypto` AES-256-GCM) e Drizzle ORM `0.45.4` — padrão já adotado no repositório (`src/db/schema.ts`, `src/lib/productivity/store.ts`).
- `gh 2.106.0` — `gh issue view --help`.

**ADR:** nenhum (segue ADRs 0002, 0004, 0006 e 0007 existentes).

## Testes
- **Unitários e DB (`make test`):**
  - `src/lib/spotify/crypto.test.ts`: AES-256-GCM, unicidade de nonce, chave ausente/inválida/alterada com tokens existentes, ausência de segredos em erros/logs.
  - `src/lib/spotify/origin.test.ts`: validação de `Origin`/`Referer`/`Sec-Fetch-Site`, `origin` ausente/inválido em `start`, restrição de `SPOTIFY_ACCOUNTS_URL`/`SPOTIFY_API_URL` em produção, `redirect: "manual"`, validação de `SPOTIFY_REDIRECT_URI` (rejeitando `localhost`).
  - `src/lib/spotify/store.db.test.ts`: uso único concorrente de `spotify_oauth_states`, preservação do `state` legítimo diante de outra sessão, desconexão concorrente durante refresh (não restaura), falha `invalid_grant` antiga não apagando conexão mais recente, preservação de `refresh_token` omitido e `rateLimitedUntil` compartilhado.
  - `src/lib/spotify/client.test.ts`: troca de código, `204` → `idle`, `429` com `Retry-After` válido/ausente/inválido, `404 NO_ACTIVE_DEVICE`, `401`/`403`, timeout 5 s sem repetição automática de `next`/`previous`, resposta inválida → `502`.
  - `src/lib/spotify/command.test.ts`: volume inteiro `0..100` (incluindo `63→68`, `63→58`, `98→100`, `2→0`), valores inválidos (`-1`, `101`, `12.5`), `supports_volume: false`, bloqueio de comandos simultâneos.
  - `src/components/spotify/spotify-panel.test.tsx`: 9 estados distintos, capa 1:1 sem sobreposição, atribuição Spotify e link de metadados, alvos ≥ 44 × 44 px, suspensão em painel inativo, aba oculta (`visibilitychange`) e modo noturno.
- **Ponta a ponta (`make e2e` e `make screenshots`):**
  - `e2e/fake-spotify.ts` + `e2e/spotify.spec.ts`: fluxo OAuth completo (sucesso com retorno ao painel Spotify e a `/settings`, cancelado, expirado, erro, replay, sessão diferente não consumindo `state`), proteção CSRF (`Origin` inválido sem efeitos externos), desconexão com confirmação em `/settings`, 9 estados, volume `63±5` e limites, ausência de repetição de `next`/`previous` em falha, `429` entre abas/manual/comando, aba oculta, preferências de painel oculto/reordenado, viewports `667 × 375` e `390 × 844`, ausência de escopos/UI da #40.
  - `e2e/telas/spotify.spec.ts` e `e2e/telas/configuracoes.spec.ts`: screenshots em `celular` (390 × 844) e `computador` (1440 × 900) via `make screenshots`.

## Passos de produção
- Criar/configurar o app no Spotify Developer Dashboard em Development Mode (com usuário na allowlist e conta Spotify Premium ativa) e registrar o Redirect URI em HTTPS (`https://<domínio>/api/spotify/auth/callback`).
- Gerar `SPOTIFY_TOKEN_ENCRYPTION_KEY` (32 bytes aleatórios, ex.: `openssl rand -base64 32`) separada de `BETTER_AUTH_SECRET` e configurar `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` e `SPOTIFY_TOKEN_ENCRYPTION_KEY` nos secrets do deploy.
- Executar a migração Drizzle (`drizzle/`) antes de subir a nova versão da aplicação.

## Riscos e dúvidas
- **Decisão normativa OAuth (`client_secret` vs PKCE S256):** conforme fontes oficiais do Spotify, `Authorization Code Flow` usa `client_secret` (`Authorization: Basic`) e `Authorization Code Flow with PKCE` usa `code_verifier` sem `client_secret`; combinar ambos no `/api/token` não é documentado e pode falhar com `400 invalid_client`/`invalid_request`. Aguarda confirmação do mantenedor entre Opção 1 (`client_secret` no servidor sem PKCE) e Opção 2 (PKCE S256 sem `client_secret` em `/api/token`).
- **Homologação real pendente:** disponibilidade de conta Spotify Premium ativa e credenciais reais de Development Mode para o CA10 antes do merge (não confirmada pelo mantenedor).
- **Concorrência com a #41 (Mapa Windy):** sobreposição em `src/app/panels.tsx` e testes de contagem fixa de 5 painéis.

## Histórico
- 2026-12-02: criação.
- 2026-12-02: revisão pré-aprovação (A1–A9) — contrato HTTP determinístico, consumo atômico de `state` ligado à sessão, geração `connectionId` para concorrência/desconexão, proteção CSRF/`Origin`/`no-referrer`, volume inteiro `0..100` no endpoint com passo `±5` na UI, `Retry-After` persistido entre abas/ações, restrição de origens externas em produção, verificação de fontes primárias do Spotify (escalando incompatibilidade `client_secret` + PKCE) e ampliação de CAs/testes.
