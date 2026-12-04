# SPEC-39: Spotify: OAuth do usuário, tocando agora e controles

**Issue:** #39 · **PRD:** F8, F11 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** aprovada · **Atualizada em:** 2026-12-02

## Contexto
O painel Spotify (F8 do PRD) permite acompanhar a faixa em reprodução e controlar a música com um ou dois toques no painel de mesa (667 × 375 px em paisagem), operando remotamente via Spotify Connect sem reproduzir áudio no navegador. Seguindo o [ADR 0006](docs/adr/0006-integracoes-externas-no-servidor.md), o [ADR 0007](docs/adr/0007-respostas-dos-route-handlers-de-integracao.md) e o [ADR 0004](docs/adr/0004-runtime-de-atualizacao-no-navegador.md), toda a comunicação OAuth e de Web API ocorre no servidor com tokens cifrados no PostgreSQL, enquanto o painel no navegador reutiliza o runtime de atualização por fonte a cada 5 s apenas quando visível.

## Objetivo
Ao concluir esta issue, o usuário autenticado no skopia consegue conectar e desconectar sua conta Spotify via OAuth no servidor, visualizar o estado completo do "Tocando agora" a cada 5 s apenas com o painel ativo e visível, e operar os controles remotos de reprodução (tocar, pausar, anterior, próxima, aleatório, repetir e volume em passos de 5%).

## Comportamento esperado

### 1. Contrato HTTP determinístico e proteção CSRF (A1, A4, B4)
1. **Ausência de sessão skopia (`src/proxy.ts` + `requireSession()`):**
   - **Endpoints de API JSON** (`GET /api/spotify/player`, `POST /api/spotify/player/command`, `DELETE /api/spotify/auth`): respondem **sempre** `401` `{ "error": "unauthorized" }` com `Cache-Control: no-store`.
   - **Endpoints de navegação OAuth** (`GET /api/spotify/auth/start`, `GET /api/spotify/auth/callback`): redirecionam **sempre** (`302`) para `/login` com `Cache-Control: no-store`.
2. **Proteção CSRF por configuração validada do servidor (`BETTER_AUTH_URL`):**
   - A origem confiável do skopia é obtida exclusivamente da variável `BETTER_AUTH_URL` (validada como URL `http:`/`https:` sem credenciais, query ou fragmento), nunca de cabeçalhos arbitrários como `Host` ou `X-Forwarded-Host`.
   - `POST /api/spotify/player/command` e `DELETE /api/spotify/auth`: exigem `Content-Type: application/json` (no `POST`) e validam `Origin` (ou, se ausente, `Referer` + `Sec-Fetch-Site: same-origin`) contra a origem confiável configurada. Origem ausente ou não autorizada responde `403` `{ "error": "forbidden_origin" }` (`Cache-Control: no-store`), sem chamadas externas nem alterações no banco.
   - `GET /api/spotify/auth/start`: rejeita `Sec-Fetch-Site: cross-site` com `403` `{ "error": "forbidden_origin" }` (`Cache-Control: no-store`); quando `Sec-Fetch-Site === "same-origin"`, exige `Referer` da origem confiável configurada.
3. **Headers e trânsito legítimo vs exposição indevida (B4):**
   - `state` e `code` transitam legitimamente nas URLs de navegação OAuth (`/authorize` e `/api/spotify/auth/callback`).
   - Todas as respostas de `/api/spotify/*` incluem `Cache-Control: no-store`; os redirects de `/api/spotify/auth/start` e `/api/spotify/auth/callback` incluem `Referrer-Policy: no-referrer`.
   - Tokens (`access_token`, `refresh_token`), `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `state` em claro, `code` e corpos brutos de erro do Spotify **nunca** aparecem em logs de aplicação, respostas JSON, mensagens de erro ou armazenamento persistente (no banco, `state` é armazenado apenas como hash SHA-256).

### 2. Fluxo OAuth confidencial, geração persistente e consumo atômico de `state` (B1, B4)
Adota-se a **Opção 1 (Authorization Code Flow para cliente confidencial no servidor)** com `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` (`Authorization: Basic`), sem PKCE (`code_verifier`/`code_challenge`).

1. **Identidade de geração persistente (`spotify_connections`):**
   - A tabela `spotify_connections` mantém **uma linha por usuário** (`user_id` PK) com `generation` (`integer` iniciando em `1`), `rate_limited_until` (`timestamptz`) e colunas nuláveis de tokens (`access_token_enc`, `refresh_token_enc`, `expires_at`, `scope`, `connected_at`, `updated_at`).
   - A linha e sua `generation` existem **mesmo quando não há tokens** (desconectado), garantindo barreira persistente contra callbacks e refreshes atrasados.
2. **Início da conexão (`GET /api/spotify/auth/start`):**
   - Parâmetro `origin`: se ausente, assume `"panel"` (`/?panel=spotify`); aceita estritamente `"panel"` ou `"settings"`. Qualquer outro valor (incluindo `?origin=`, URL externa ou path arbitrário) responde `400` `{ "error": "invalid_request" }` sem redirect e sem criar `state`.
   - Se a configuração Spotify estiver ausente ou inválida, redireciona (`302`) para o destino interno resolvido com `?spotify=not_configured`.
   - Em transação curta no PostgreSQL (`SET LOCAL lock_timeout = '3000ms'`):
     1. Garante a linha em `spotify_connections` (`INSERT ... ON CONFLICT (user_id) DO NOTHING`) e lê `generation` atual (`expectedGeneration`).
     2. Remove estados expirados (`DELETE FROM spotify_oauth_states WHERE expires_at <= now()`).
     3. Gera `state` aleatório de 32 bytes (`crypto.randomBytes(32).toString("base64url")`) e grava seu hash SHA-256 (`state_hash`), `user_id`, `session_id`, `origin`, `expected_generation = expectedGeneration` e `expires_at` (TTL de **10 minutos**) em `spotify_oauth_states`.
   - **Política para duas tentativas simultâneas de conexão:** ambas leem a mesma `expectedGeneration` atual e recebem seus próprios `state_hash`. A **primeira** que concluir o callback incrementa `generation` (`G → G + 1`); a segunda, ao validar `WHERE generation = expected_generation`, encontra 0 linhas e é descartada com `?spotify=expired` (política determinística: *primeiro callback concluído vence*).
   - Redireciona (`302`) para `<SPOTIFY_ACCOUNTS_URL>/authorize` com `response_type=code`, `client_id`, `scope="user-read-playback-state user-modify-playback-state"`, `redirect_uri` e `state`.
3. **Callback (`GET /api/spotify/auth/callback`):**
   - Se `state` estiver ausente ou vazio, redireciona (`302`) para `/?panel=spotify&spotify=error`.
   - Consome o `state` **atomicamente vinculado ao usuário e à sessão atual**:
     `DELETE FROM spotify_oauth_states WHERE state_hash = $1 AND user_id = $2 AND session_id = $3 RETURNING *`
   - Se outra sessão ou usuário tentar usar o `state` legítimo, a cláusula `WHERE` não casa, o `state` legítimo **não** é consumido e a requisição estranha redireciona para `/?panel=spotify&spotify=expired`.
   - Replay / callback duplicado: a segunda chamada não encontra registro e redireciona para `/?panel=spotify&spotify=expired` sem chamar `/api/token`.
   - Se `row.expiresAt <= now`, redireciona para o destino mapeado de `row.origin` com `?spotify=expired`.
   - Se `error=access_denied`, redireciona com `?spotify=cancelled`. Se outro `error` ou `code` ausente, redireciona com `?spotify=error`.
   - Troca `code` por tokens em `POST <SPOTIFY_ACCOUNTS_URL>/api/token` usando `Authorization: Basic base64(client_id:client_secret)`, `grant_type=authorization_code`, `code`, `redirect_uri`, `redirect: "manual"` e timeout de **5.000 ms**. Em falha, redireciona para o destino mapeado com `?spotify=error`.
   - Em transação curta (`lock_timeout = 3000ms`), executa atualização condicional por geração:
     `UPDATE spotify_connections SET generation = generation + 1, access_token_enc = $3, refresh_token_enc = $4, expires_at = $5, scope = $6, connected_at = now(), updated_at = now() WHERE user_id = $1 AND generation = $2 RETURNING generation`
     - Se **0 linhas** forem atualizadas (desconexão ou outra conexão concluída enquanto a chamada externa estava em voo), **não** restaura a conexão e redireciona para o destino mapeado com `?spotify=expired`.
     - Se **1 linha** for atualizada, redireciona (`302`) para `/?panel=spotify&spotify=connected` ou `/settings?spotify=connected` (preservando `rate_limited_until`).
4. **Desconexão explícita (`/settings`):**
   - Disponível exclusivamente na seção "Integrações" de `/settings`, com confirmação explícita ("Desconectar Spotify" → "Confirmar desconexão" / "Cancelar").
   - `DELETE /api/spotify/auth` executa em transação (`lock_timeout = 3000ms`):
     1. `UPDATE spotify_connections SET generation = generation + 1, access_token_enc = NULL, refresh_token_enc = NULL, expires_at = NULL, scope = NULL, connected_at = NULL, updated_at = now() WHERE user_id = $1` (preservando `rate_limited_until`).
     2. `DELETE FROM spotify_oauth_states WHERE user_id = $1` (invalida todas as autorizações OAuth pendentes).
   - Responde `200 { "disconnected": true }` e a UI exibe instrução e link para revogar na conta Spotify (`https://www.spotify.com/account/apps/`).

### 3. Armazenamento cifrado, comportamento da chave e sigilo
- `access_token` e `refresh_token` são cifrados em **AES-256-GCM** (`node:crypto`) com `SPOTIFY_TOKEN_ENCRYPTION_KEY` (32 bytes em base64 ou 64 hex, separada de `BETTER_AUTH_SECRET`) e **nonce único de 12 bytes** por operação (`v1:<iv_b64>:<authTag_b64>:<ciphertext_b64>`).
- Sem `SPOTIFY_TOKEN_ENCRYPTION_KEY` válida (≠ 32 bytes), o app sobe e `next build` passa (ADR 0006), mas `/api/spotify/*` responde `503 { "error": "spotify_not_configured" }` (ou `?spotify=not_configured` em `start`).
- Se a chave for alterada com tokens já gravados, a falha de `authTag` na decifração limpa os tokens ilegíveis daquela geração (`WHERE user_id = $1 AND generation = $2`, incrementando `generation`) sem vazar dados em logs e responde `403 { "error": "spotify_unauthorized" }`.

### 4. Renovação concorrente segura e topologia do skopia (B2)
- **Topologia efetiva do skopia:** o skopia roda como **processo único Node.js** (`node server.js` no Docker / `pnpm start` no E2E) conectado ao PostgreSQL, atendendo um único usuário (sem Redis, filas ou múltiplas instâncias).
- **Garantias dentro do processo e no PostgreSQL:**
  1. Uma leitura curta em `spotify_connections` verifica `expiresAt > now + 60_000`. Se válido, usa o `access_token` diretamente.
  2. Se precisar renovar, o servidor deduplica em memória por `(userId, generation)` (**single-flight dentro do processo único**, sem manter trava `FOR UPDATE` do banco aberta durante I/O HTTP externo; timeout da chamada a `/api/token` = **5.000 ms**). Nota explícita: o single-flight em memória protege concorrência dentro do mesmo processo Node.js e não pretende ser trava distribuída multiprocesso.
  3. Ao receber a resposta de `/api/token`, abre transação curta (`SET LOCAL lock_timeout = '3000ms'`) e aplica atualização condicional `WHERE user_id = $1 AND generation = $2`, **incrementando `generation = generation + 1`**:
     - Se `0` linhas forem atualizadas (desconexão ou outra conexão/refresh já avançou a geração, ou resposta atrasada/perdida), descarta o resultado obsoleto sem sobrescrever tokens nem restaurar conexão desconectada.
     - Se a resposta de renovação omitir `refresh_token`, preserva o `refresh_token` anterior cifrado com novo nonce; se incluir novo `refresh_token` (rotação), persiste o novo.
     - Se `/api/token` responder `400 invalid_grant` ou `401`, executa `UPDATE spotify_connections SET generation = generation + 1, access_token_enc = NULL, refresh_token_enc = NULL, expires_at = NULL, scope = NULL, connected_at = NULL WHERE user_id = $1 AND generation = $2` e responde `403 { "error": "spotify_unauthorized" }`.

### 5. Segurança das origens externas e validação de URLs (B4)
- **Origens externas permitidas:**
  - Em produção (`NODE_ENV === "production"` sem flag de E2E), `SPOTIFY_ACCOUNTS_URL` aceita apenas `https://accounts.spotify.com` e `SPOTIFY_API_URL` aceita apenas `https://api.spotify.com`.
  - Em execução E2E explicitamente controlada (`playwright.config.ts` / `playwright.telas.config.ts`, mesmo com `NODE_ENV=production`) ou testes unitários, endpoints falsos em loopback (`http://127.0.0.1:<porta>` ou `http://[::1]:<porta>`) são permitidos **apenas** quando `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS=1` estiver definido (variável proibida em `.env.example`, `compose.yaml` e secrets de produção).
  - Toda URL externa configurada é validada rejeitando credenciais embutidas (`user:pass@`), query (`?`) e fragmento (`#`).
  - Todas as chamadas HTTP externas usam `redirect: "manual"` e `AbortSignal.timeout(5_000)`: qualquer `3xx` é rejeitado como `502 { "error": "spotify_unavailable" }`.
- **Validação de `SPOTIFY_REDIRECT_URI`:**
  - Em produção: exige `https://` válido, sem credenciais embutidas, sem fragmento `#` e sem query.
  - Em desenvolvimento/worktree/E2E: aceita `http://127.0.0.1:<porta>/api/spotify/auth/callback` (ex.: `:3000` em `make dev`, `:3100` em `make e2e`, ou a porta configurada para a worktree #39 na homologação local) ou `http://[::1]:<porta>/...` ou `https://...`, **rejeitando `localhost`** conforme regra oficial do Spotify.

### 6. Rate limits, efeitos indeterminados, estados e volume (A5, A6, B3)
- **Rate limit atômico e monotônico (`B3`):**
  - Ao receber HTTP `429`, lê `Retry-After` (inteiro positivo em segundos; se ausente, inválido ou `<= 0`, usa fallback de **30 segundos**).
  - Atualiza `rate_limited_until` de forma atômica sem jamais reduzir um prazo vigente maior:
    `UPDATE spotify_connections SET rate_limited_until = GREATEST(COALESCE(rate_limited_until, to_timestamp(0)), $2) WHERE user_id = $1`
  - Reforça o teto compartilhado com o estado em memória do processo (por aplicação/Client ID), preservando `rate_limited_until` mesmo após desconexão ou reconexão.
  - **Em voo vs novas requisições:** requisições já em voo antes do conhecimento do `429` concluem normalmente (e uma resposta `200` atrasada não limpa `rate_limited_until` já registrado); **qualquer nova requisição** (`GET /api/spotify/player` ou `POST /api/spotify/player/command`, incluindo atualização manual e pós-comando) iniciada enquanto `now < rate_limited_until` é barrada antes de chamar o Spotify, respondendo `429` `{ "error": "spotify_rate_limited", "retryAfterSeconds": <restante> }` com cabeçalho `Retry-After: <restante>`.
- **Comandos e volume:**
  - `POST /api/spotify/player/command` aceita `play`, `pause`, `next`, `previous`, `shuffle`, `repeat` e `volume` (`percent` inteiro de `0` a `100`, sem exigir múltiplo de 5).
  - Botões `-` / `+` na UI calculam `Math.max(0, current - 5)` e `Math.min(100, current + 5)` (`63%→68%`, `63%→58%`, `98%→100%`, `2%→0%`), com alvos ≥ 44 × 44 px, sem slider contínuo; controles bloqueiam reenvio simultâneo enquanto em voo sem aplicar estado otimista permanente.
  - Em timeout (5.000 ms), erro de rede, `404 NO_ACTIVE_DEVICE`, `403`, `429` ou `502`: **nunca** repetir automaticamente `next`, `previous` ou qualquer comando; observar o estado externo antes de sugerir nova ação, sem loops adicionais.
- **9 estados distintos na UI** (via `GET /me/player`): (1) não configurado (`503`), (2) desconectado (`access_token_enc IS NULL`), (3) autorização expirada (`403 spotify_unauthorized`), (4) sem reprodução disponível (`204` → `idle`, não erro de auth, com link "Abrir Spotify"), (5) pausado, (6) ativo, (7) dispositivo indisponível/restrito (`NO_ACTIVE_DEVICE` / `403` / `disallows` / `supports_volume === false`), (8) rate limit (`429`), (9) indisponível (`502`).

### 7. Suspensão de polling, atribuição visual e fronteira com a #40
- `spotifySource` usa `defineSource` com `refreshPolicies.spotifyNowPlaying` (5 s / velho em 30 s) e `cache: false`, suspendendo polling fora do painel ativo, em aba oculta e em modo noturno.
- Logo oficial Spotify, link direto nos metadados, capa 1:1 limpa sem sobreposição e sem Web Playback SDK.
- Fronteira com a #40: sem listagem/seleção/transferência de dispositivos e sem playlists/biblioteca.

## Telas

### spotify
**Rota:** `/` (painel no carrossel, `id: "spotify"`, título `"Spotify"`)

**O que aparece:**
- Em 667 × 375 px (paisagem) e 390 × 844 px: cabeçalho com `"Spotify"`, logo oficial Spotify, dispositivo ativo e `SourceStatus`; capa 1:1 limpa; faixa/artista/álbum com link; barra de progresso; controles e volume (`-`, `%`, `+`) com alvos ≥ 44 × 44 px; mensagens e ações únicas para os estados de indisponibilidade e retorno OAuth.

**Ações:**
- **Conectar / Reconectar Spotify** → `/api/spotify/auth/start?origin=panel`.
- **Controles e Volume `-`/`+`** → `POST /api/spotify/player/command`.
- **Abrir Spotify** (`idle`) → `https://open.spotify.com`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Conta conectada e fake Spotify respondendo faixa em reprodução (`is_playing: true`) | sim |
| desconectado | Sem tokens em `spotify_connections` (`status: "disconnected"`) | sim |
| vazio | Conta conectada e `GET /me/player` retornando `204` (`status: "idle"`) | sim |
| erro | Fake Spotify respondendo `502` / `429` ou `403 spotify_unauthorized` | sim |
| carregando | Estado inicial antes da primeira resposta do `/api/spotify/player` | não — transição dura menos que a captura |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings` (seção "Integrações · Spotify")

**O que aparece:**
- Estado da conexão Spotify, botão **"Conectar Spotify"** (`origin=settings`) ou **"Desconectar Spotify"** com confirmação explícita e link `https://www.spotify.com/account/apps/`.

**Ações:**
- **Conectar Spotify** → `/api/spotify/auth/start?origin=settings`.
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
| CA1 | `GET /api/spotify/auth/start` redireciona para `/login` sem sessão, rejeita `Sec-Fetch-Site: cross-site` (`403 forbidden_origin`) contra `BETTER_AUTH_URL`, assume `origin=panel` quando ausente, rejeita `origin` inválido (`400 invalid_request`) sem `state`, grava `state` SHA-256 (32 bytes, TTL 10 min) ligado a `user_id`, `session_id` e `expected_generation` sem PKCE e sem expor segredos. | unitário + db + e2e |
| CA2 | `GET /api/spotify/auth/callback` redireciona para `/login` sem sessão, consome `state` atomicamente via `DELETE ... WHERE state_hash AND user_id AND session_id`, preserva `state` legítimo diante de outra sessão, bloqueia replay/expiração, usa `UPDATE ... WHERE user_id AND generation` impedindo restauração após desconexão em voo ou sobrescrita entre tentativas simultâneas, e retorna ao destino de origem com `no-store` e `no-referrer`. | unitário + db + e2e |
| CA3 | `access_token` e `refresh_token` são cifrados em AES-256-GCM com `SPOTIFY_TOKEN_ENCRYPTION_KEY` (separada de `BETTER_AUTH_SECRET`) e nonce único de 12 bytes; chave ausente/inválida retorna `503 spotify_not_configured`; alteração da chave com tokens existentes limpa os tokens da geração sem vazar segredos em logs e responde `403 spotify_unauthorized`. | unitário + db |
| CA4 | Renovação concorrente no processo único usa single-flight em memória por `(userId, generation)` + transação curta (`lock_timeout` 3 s) com `UPDATE ... WHERE user_id AND generation` (incrementando `generation`), preserva `refresh_token` omitido, grava rotação quando houver, impede que refresh/erro `invalid_grant` atrasado modifique ou apague conexão desconectada ou mais recente, e responde `403 spotify_unauthorized` em `invalid_grant` atual. | unitário + db |
| CA5 | `POST /api/spotify/player/command` e `DELETE /api/spotify/auth` respondem `401 unauthorized` sem sessão, validam `Origin`/`Referer` + `Sec-Fetch-Site` contra `BETTER_AUTH_URL` (`403 forbidden_origin` sem efeitos externos), e a desconexão em `/settings` exige confirmação explícita, incrementa `generation`, limpa tokens, apaga `spotify_oauth_states` do usuário e preserva `rate_limited_until`. | unitário + db + e2e |
| CA6 | `GET /api/spotify/player` usa `GET /me/player` com escopos mínimos (`user-read-playback-state`, `user-modify-playback-state`), trata `204` como `idle` com link "Abrir Spotify", atualiza `rate_limited_until` com `GREATEST(...)` (respeitando `Retry-After` ou fallback 30 s, preservado após reconexão e bloqueando novas leituras/comandos entre abas), e a UI distingue todos os 9 estados. | unitário + db + e2e |
| CA7 | `POST /api/spotify/player/command` aceita `volume` inteiro `0..100`; botões `-`/`+` calculam `±5` com clamp `[0, 100]` (`63→68`, `63→58`, `98→100`, `2→0`), alvos ≥ 44 × 44 px, sem slider; comandos bloqueiam envio simultâneo sem estado otimista permanente, nunca repetem `next`/`previous` após timeout/erro/efeito indeterminado e observam o estado externo antes de nova ação. | unitário + e2e |
| CA8 | Painel usa `refreshPolicies.spotifyNowPlaying` (5 s / 30 s, `cache: false`), exibe capa 1:1 limpa, atribuição oficial Spotify com link de metadados, funciona em `667 × 375` e `390 × 844`, respeita painel oculto/reordenado e suspende polling fora do painel ativo, em aba oculta e em modo noturno. | unitário + e2e |
| CA9 | Origens externas são restritas às URLs oficiais em produção (exceção loopback em E2E controlada exclusivamente por `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS=1`), URLs com credenciais/query/fragmento e `localhost` em `SPOTIFY_REDIRECT_URI` são rejeitadas, `redirect: "manual"` bloqueia `3xx`, sem escopos/UI da #40; casos adversariais E2E e capturas `make screenshots` completos. | unitário + e2e + screenshots |
| CA10 | Homologação real obrigatória antes do merge com conta Spotify Premium ativa em Development Mode e `SPOTIFY_REDIRECT_URI` compatível com a porta da worktree/dev, validando OAuth real, `GET /me/player` e controles no Spotify Connect (conta Premium ainda pendente de confirmação do mantenedor). | manual — exige conta Spotify Premium ativa e credenciais reais de Development Mode fora do CI |

## Fora de escopo
- Listagem, seleção e transferência entre dispositivos Spotify Connect (issue #40).
- Listagem e reprodução de playlists ou busca na biblioteca (issue #40).
- PKCE (`code_verifier`/`code_challenge`) nesta entrega (alternativa possível no servidor, não escolhida conforme decisão do mantenedor).
- Reprodução de áudio embutida no navegador (Web Playback SDK) e slider contínuo de volume.
- Alteração ou criação de arquivos da issue #41 (Mapa Windy).

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts` e migração em `drizzle/`: tabelas `spotify_connections` e `spotify_oauth_states`.
- `src/lib/spotify/types.ts`, `config.ts`, `crypto.ts`, `store.ts`, `client.ts`, `fetch-spotify.ts`, `source.ts`, `origin.ts`.
- `src/app/api/spotify/auth/start/route.ts`, `callback/route.ts`, `route.ts` (`DELETE`), `player/route.ts` (`GET`), `player/command/route.ts` (`POST`).
- `src/components/spotify/spotify-panel.tsx`, `spotify-brand.tsx`, `spotify-settings-section.tsx`.
- `src/app/panels.tsx`, `src/app/settings/page.tsx`, `src/app/settings/settings-form.tsx`, `.env.example`, `compose.yaml`, `playwright.config.ts`, `playwright.telas.config.ts`.
- `e2e/fake-spotify.ts`, `e2e/spotify.spec.ts`, `e2e/telas/spotify.spec.ts`, `e2e/telas/configuracoes.spec.ts`.
- **Sobreposição com #41 (Mapa Windy):** `src/app/panels.tsx`, `src/app/page.test.tsx`, `e2e/carousel.spec.ts` e `e2e/preferences.spec.ts` assumem 5 painéis fixos; na #39 atualizar apenas para incluir `"Spotify"` sem tocar em arquivos da #41.

**Dados:**
- `spotify_connections`: `user_id` (PK, FK `user.id` cascade), `generation` (`integer` NOT NULL default `1`), `access_token_enc` (`text`), `refresh_token_enc` (`text`), `expires_at` (`timestamp with time zone`), `scope` (`text`), `rate_limited_until` (`timestamp with time zone`), `connected_at` (`timestamp with time zone`), `updated_at` (`timestamp with time zone` NOT NULL).
- `spotify_oauth_states`: `state_hash` (PK, `text`), `user_id` (`text` FK `user.id` cascade), `session_id` (`text` NOT NULL), `origin` (`text` NOT NULL), `expected_generation` (`integer` NOT NULL), `expires_at` (`timestamp with time zone` NOT NULL), `created_at` (`timestamp with time zone` NOT NULL).

**Interfaces:**
- `GET /api/spotify/auth/start?origin=panel|settings` → `302` Spotify / `/login` / destino com `?spotify=not_configured` ou `400`/`403`.
- `GET /api/spotify/auth/callback?code=...&state=...` → `302` `/login` ou `/?panel=spotify&spotify=...` / `/settings?spotify=...`.
- `DELETE /api/spotify/auth` → `200 { disconnected: true }` ou `401`/`403`.
- `GET /api/spotify/player` → `200 SpotifyPlayerSnapshot` ou `401`/`403`/`429`/`502`/`503`.
- `POST /api/spotify/player/command` → `{ action, state?, percent? }` (`percent` inteiro `0..100`) → `200 { ok: true }` ou `400`/`401`/`403`/`404`/`429`/`502`/`503`.

**Decisões:**
- **Authorization Code Flow confidencial no servidor (decisão do mantenedor):** usa `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` (`Authorization: Basic`), sem PKCE (`code_verifier`/`code_challenge`). PKCE também pode ser executado no servidor, mas não é a alternativa escolhida nesta entrega; evita-se combinar `client_secret` e `code_verifier` por ausência de contrato documentado pelo Spotify. Alternativa descartada: PKCE no navegador ou PKCE no servidor.
- **Geração persistente em `spotify_connections`:** mantém `generation` e `rate_limited_until` mesmo sem tokens, impedindo restauração após desconexão e sobrescrita por callbacks/refreshes atrasados. Alternativa descartada: tabela que some na desconexão.
- **Single-flight em memória + atualização condicional no PostgreSQL:** coerente com a topologia de processo único do skopia, sem Redis/filas e sem segurar `FOR UPDATE` durante I/O HTTP. Alternativa descartada: trava distribuída externa.
- **Escopos mínimos confirmados:** `user-read-playback-state` e `user-modify-playback-state` (removido `user-read-currently-playing`, redundante para `GET /me/player`). Alternativa descartada: escopos redundantes ou da #40.
- **Cifra AES-256-GCM, runtime ADR 0004, erros ADR 0007 e sem Web Playback SDK:** mantidos.

**Fontes da documentação:**
- Spotify Web API — Authorization Code Flow (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/tutorials/code-flow`
- Spotify Web API — Authorization Code Flow with PKCE (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow`
- Spotify Web API — Redirect URIs (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/redirect_uri`
- Spotify Web API — Quota Modes / Development Mode (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/quota-modes`
- Spotify Web API — Scopes, `GET /v1/me/player` e Rate Limits (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/scopes`, `https://developer.spotify.com/documentation/web-api/reference/get-information-about-the-users-current-playback` e `https://developer.spotify.com/documentation/web-api/concepts/rate-limits`
- Spotify Web API — Design & Branding Guidelines (verificado em 2026-12-02): `https://developer.spotify.com/documentation/web-api/concepts/design-guidelines`
- Next.js `16.4.6` — doc local `node_modules/next/dist/docs/01-app/` (Route Handlers, `NextResponse`, `redirect`).
- Node.js `>=26 <27` (`node:crypto` AES-256-GCM) e Drizzle ORM `0.45.4` — padrão já adotado no repositório (`src/db/schema.ts`, `src/lib/productivity/store.ts`).
- `gh 2.106.0` — `gh issue view --help`.

**ADR:** nenhum (segue ADRs 0002, 0004, 0006 e 0007 existentes).

## Testes
- **Unitários e DB (`make test`):**
  - `src/lib/spotify/crypto.test.ts`: AES-256-GCM, unicidade de nonce, chave ausente/inválida/alterada com tokens existentes, ausência de segredos em logs/erros.
  - `src/lib/spotify/origin.test.ts`: validação CSRF contra `BETTER_AUTH_URL`, `origin` ausente/inválido em `start`, restrição de origens externas em produção (com e sem `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS=1`), rejeição de credenciais/query/fragmento e `localhost`, `redirect: "manual"`.
  - `src/lib/spotify/store.db.test.ts`: barreiras de sincronização determinísticas antes e depois das chamadas externas para: (i) callback que consumiu `state` e é desconectado durante `/api/token` (não restaura), (ii) duas tentativas simultâneas de conexão (primeira vence, segunda descartada), (iii) refresh atrasado e `invalid_grant` antigo não alteram conexão mais recente, (iv) sessão estranha não consome `state` legítimo, (v) `GREATEST` em `rate_limited_until` (resposta menor atrasada não reduz prazo e reconexão preserva bloqueio).
  - `src/lib/spotify/client.test.ts`: troca de código com `Authorization: Basic`, renovação e rotação/preservação de `refresh_token`, `204` → `idle`, `429` (`Retry-After` válido/ausente/inválido), `404 NO_ACTIVE_DEVICE`, `401`/`403`, timeout 5 s sem retry automático de `next`/`previous`, resposta inválida → `502`.
  - `src/lib/spotify/command.test.ts`: volume inteiro `0..100` (`63→68`, `63→58`, `98→100`, `2→0`), inválidos (`-1`, `101`, `12.5`), `supports_volume: false`, bloqueio simultâneo.
  - `src/components/spotify/spotify-panel.test.tsx`: 9 estados, capa 1:1 limpa, atribuição Spotify e link de metadados, alvos ≥ 44 px, suspensão em painel inativo, aba oculta e modo noturno.
- **Ponta a ponta (`make e2e` e `make screenshots`):**
  - `e2e/fake-spotify.ts` + `e2e/spotify.spec.ts` (com `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS=1` apenas no Playwright): fluxo OAuth completo (retorno ao painel e `/settings`, cancelado, expirado, erro, replay, sessão estranha), CSRF `Origin` inválido sem efeitos externos, desconexão com confirmação em `/settings`, 9 estados, volume `63±5` e limites, sem retry em `next`/`previous`, `429` entre abas/manual/comando, aba oculta, painel oculto/reordenado, `667 × 375` e `390 × 844`, sem escopos/UI da #40.
  - `e2e/telas/spotify.spec.ts` e `e2e/telas/configuracoes.spec.ts`: `make screenshots` (`celular` e `computador`).

## Passos de produção
- Criar/configurar o app no Spotify Developer Dashboard em Development Mode (com usuário na allowlist e conta Spotify Premium ativa) e registrar `SPOTIFY_REDIRECT_URI` em HTTPS (`https://<domínio>/api/spotify/auth/callback`).
- Gerar `SPOTIFY_TOKEN_ENCRYPTION_KEY` (32 bytes aleatórios) separada de `BETTER_AUTH_SECRET` e configurar `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` e `SPOTIFY_TOKEN_ENCRYPTION_KEY` nos secrets do deploy (nunca definir `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS` em produção).
- Executar a migração Drizzle (`drizzle/`) antes de subir a nova versão da aplicação.

## Riscos e dúvidas
- **Homologação real pendente:** disponibilidade de conta Spotify Premium ativa e credenciais reais de Development Mode para o CA10 antes do merge (não confirmada pelo mantenedor).
- **Concorrência com a #41 (Mapa Windy):** sobreposição em `src/app/panels.tsx` e testes de contagem fixa de 5 painéis.

## Histórico
- 2026-12-02: criação.
- 2026-12-02: revisão pré-aprovação (A1–A9).
- 2026-12-02: fechamento da revisão técnica (decisão OAuth Opção 1 sem PKCE, geração persistente `spotify_connections`, single-flight de processo único, `GREATEST` em `rate_limited_until`, escopos mínimos `user-read-playback-state` e `user-modify-playback-state`, contratos B1–B4).
- 2026-12-02: aprovada.
