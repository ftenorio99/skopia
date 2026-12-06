# SPEC-51: Documentação operacional, backup, recuperação e rollback

**Issue:** #51 · **PRD:** base (M5 · item 22) · **Fonte do escopo:** — · **Classe:** documentacao · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-06

## Contexto
No marco M5 (Consolidação operacional, item 22 do fatiamento em `docs/prd.md`), o skopia precisa fechar a base operacional antes do deploy produtivo (#52) e da homologação integrada em dispositivo físico (#53) que autorizará desligar o Focus Dock. O requisito não funcional "Operação e continuidade (M5)" e os critérios de encerramento do M5 exigem runbook de deploy manual, gestão e preservação dos segredos necessários à recuperação operacional, backup e restauração verificáveis do PostgreSQL, diretrizes de compatibilidade de migrações do banco e procedimento validado de rollback da aplicação. Os ADRs 0002 e 0006 e as SPECs #6 a #41 já acumularam passos operacionais específicos (migrações via `tools/migrate.mjs`, criação do usuário único via `tools/create-user.mjs`, configuração de segredos do kairo, Spotify e Better Auth) que ainda não estão consolidados num guia único nem validados ponta a ponta contra o `compose.yaml` atual (`postgres:19-alpine`).

## Objetivo
O repositório passa a contar com um runbook operacional completo em `docs/runbook.md` (referenciado a partir do `README.md`) cobrindo deploy manual, inventário e preservação de segredos, backup e restauração verificáveis do PostgreSQL, compatibilidade de migrações e rollback da aplicação sobre a pilha Docker Compose já versionada, com os procedimentos de backup, restauração e rollback validados na prática em ambiente local antes do merge.

## Comportamento esperado

### 1. Estrutura e localização da documentação
- Criar `docs/runbook.md` em português, organizado como guia operacional direto para execução humana em servidor de produção (sem exigir conhecimento prévio da conversa de desenvolvimento) e usando exclusivamente domínios e valores fictícios de exemplo (ex.: `https://skopia.exemplo.com`, `https://kairo.exemplo.com`), sem citar hosts reais nem credenciais listados em `.fabrica/producao.txt`.
- Atualizar `README.md` adicionando uma seção curta (ou referência explícita em "Como rodar") apontando para `docs/runbook.md` para deploy manual, segredos, backup, restauração, migrações e rollback, preservando todas as instruções atuais de desenvolvimento local e testes.
- Não alterar código de produção, `compose.yaml`, `Dockerfile`, `Makefile` nem `.env.example` (escopo estritamente documental + validação prática local).

### 2. Topologia e pré-requisitos de produção (`docs/runbook.md`)
Documentar a topologia suportada a partir dos artefatos reais do repositório:
- **Pilha versionada:** `compose.yaml` + `Dockerfile` + `Makefile` + `.nvmrc` (Node 26).
  - Serviço `db`: `postgres:19-alpine`, volume persistente `skopia-pgdata` montado em `/var/lib/postgresql` (convenção do PostgreSQL 18+, conforme `compose.yaml`), publicado apenas em `127.0.0.1:${POSTGRES_PORT:-5432}:5432` (nunca exposto na rede externa).
  - Serviço `migrate`: usa a imagem `skopia:local` (`pull_policy: never`), roda `node tools/migrate.mjs` (`scripts/migrate.ts` empacotado via `esbuild` no `Dockerfile`) após `db` ficar saudável (`pg_isready`), aplica as migrações pendentes de `drizzle/` e encerra (`restart: "no"`).
  - Serviço `app`: imagem `skopia:local` construída com `NODE_VERSION` do `.nvmrc`, executa `.next/standalone/server.js` como usuário `node`, publicado apenas em `127.0.0.1:3000:3000`, depende de `db` saudável e `migrate` concluído com sucesso, e possui `HEALTHCHECK` nativo chamando `GET http://127.0.0.1:3000/api/health` (espera HTTP `200` com `{"status":"ok","database":"ok"}`).
- **Proxy reverso HTTPS na frente do `app`:**
  - Termina TLS/HTTPS no domínio público do skopia e encaminha para `http://127.0.0.1:3000`.
  - Encaminha `Host`, `X-Forwarded-Proto: https`, `X-Forwarded-Host` e **sobrescreve** o cabeçalho configurado em `AUTH_IP_HEADER` (ex.: `X-Real-IP`) com o IP real do cliente — nunca confiar num valor enviado pelo navegador, para que o limite de tentativas do login (5 tentativas a cada 60 s em memória em `/sign-in/email`, `src/lib/auth/index.ts`) conte pelo cliente real e não possa ser falsificado.
  - Mantém acessíveis sem interferência de cache agressivo `/api/auth/*`, `/api/health` e os ativos públicos da PWA liberados no matcher de `src/proxy.ts` (`manifest.webmanifest`, `favicon.ico`, `icons/*`).
- **Pré-requisitos no host:** Docker Engine + Docker Compose v2+, `make`, `git`, `openssl`, `curl`, `sha256sum` e acesso a um cofre/armazenamento externo cifrado para backup dos dumps e segredos.

### 3. Deploy manual (primeiro deploy e atualizações)
Documentar dois roteiros explícitos e ordenados:

| Cenário | Passos obrigatórios no runbook |
|---|---|
| **Primeiro deploy (ambiente limpo)** | 1. Clonar o repositório no commit/tag aprovado da `main`.<br>2. Criar `.env` fora do Git (`cp .env.example .env && chmod 600 .env`) e preencher todas as variáveis e segredos de produção (seção 4).<br>3. Conferir que nenhuma variável exclusiva de teste/E2E (`SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL`) está habilitada para produção.<br>4. Subir a pilha com `make up` (`docker compose up -d --build --wait`), aguardando `db`, `migrate` e `app` saudáveis.<br>5. Taguear a imagem construída como marco inicial (ex.: `docker tag skopia:local skopia:release-$(git rev-parse --short HEAD)`).<br>6. Criar o usuário único sem gravar a senha no histórico do shell (`read -s SKOPIA_USER_PASSWORD && export SKOPIA_USER_PASSWORD`, executar `docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs` e imediatamente `unset SKOPIA_USER_PASSWORD`).<br>7. Executar o checklist pós-deploy (saúde local e via HTTPS, `docker compose ps`, logs de `migrate` e `app`, login real, configuração de preferências manuais como local do clima e modo noturno, conexão OAuth do Spotify e conferência de kairo/Open-Meteo/Windy). |
| **Deploy de atualização (release nova)** | 1. Conferir estado atual (`docker compose ps`, `git rev-parse --short HEAD`) e revisar quais migrações novas existem em `drizzle/` (seção 6) e se há `Passos de produção` na SPEC/PR da release.<br>2. **Preservar imagem anterior para rollback:** `docker tag skopia:local skopia:rollback-$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD)`.<br>3. **Executar backup lógico pré-deploy** do PostgreSQL e validar integridade com `pg_restore --list` (seção 5). **Regra de bloqueio:** se o backup falhar, gerar arquivo de 0 bytes ou falhar na leitura do TOC, **abortar o deploy antes de atualizar código ou rodar `make up`**.<br>4. Atualizar o checkout para o commit/tag aprovado da `main` (`git fetch --tags && git checkout <ref>`) e atualizar `.env` caso a release introduza novas variáveis.<br>5. Executar `make up` (constrói a nova `skopia:local`, executa `migrate` automaticamente antes de subir `app` e aguarda o healthcheck).<br>6. Taguear a imagem nova (`skopia:release-<sha>`).<br>7. Executar o checklist pós-deploy (`curl -fsS http://127.0.0.1:3000/api/health`, verificação via `https://<domínio>/api/health`, `docker compose logs --tail=50 migrate app`, validação de login e painéis). Se falhar, acionar o procedimento de rollback (seção 7). |

- Incluir também nota operacional consolidando os passos pós-deploy específicos das SPECs anteriores (a executar na primeira implantação em #52 ou quando aplicável): token do kairo com escopo "leitura e conclusão" (SPEC-16); recriação manual de preferências como local do clima e modo noturno em Configurações (SPEC-24, SPEC-25); cadastro do app no Spotify Developer Dashboard em Development Mode com `SPOTIFY_REDIRECT_URI` em HTTPS e usuário na allowlist com conta Spotify Premium (SPEC-39); e conferência de enquadramento nos Termos de Uso do Windy (SPEC-41).

### 4. Inventário, preservação e rotação de segredos
Documentar tabela completa cobrindo **todas** as variáveis lidas em `compose.yaml`, `.env.example` e `src/`/`scripts/`:

| Variável | Classificação | Obrigatória em produção? | Geração / Formato | Impacto de perda ou rotação e procedimento |
|---|---|---|---|---|
| `POSTGRES_USER`, `POSTGRES_DB` | Configuração | Sim (padrão `skopia`) | Identificador alfanumérico | Alterar após a criação do volume `skopia-pgdata` **não** altera o banco já inicializado (o entrypoint da imagem oficial ignora essas variáveis em volume existente). |
| `POSTGRES_PASSWORD` | Segredo crítico | Sim | `openssl rand -hex 24` (sem caracteres que quebrem URI sem escape, como `@`, `:`, `/`, `?`, `#`, `%`, pois o `compose.yaml` interpola direto em `DATABASE_URL`) | Em volume já existente, trocar no `.env` sem rodar `ALTER USER <usuario> WITH PASSWORD '...';` no Postgres quebra `migrate` e `app`. Procedimento: executar `ALTER USER`, atualizar `.env`, reiniciar `app`. |
| `DATABASE_URL` | Segredo derivado | Montada no `compose.yaml` (e usada por comandos locais) | `postgres://<user>:<pass>@db:5432/<db>` | Mantida sincronizada com `POSTGRES_*`. Nunca commitar. |
| `BETTER_AUTH_SECRET` | Segredo crítico | Sim | `openssl rand -base64 32` (chave própria, nunca reutilizada em `SPOTIFY_TOKEN_ENCRYPTION_KEY`) | Perda ou troca (seguida de reinício do `app`) invalida imediatamente todas as sessões ativas em `session`; a senha do usuário em `account` **não** é perdida — basta fazer login novamente. |
| `BETTER_AUTH_URL` | Configuração crítica | Sim | Origem HTTPS pública sem barra final (ex.: `https://skopia.exemplo.com`) | Controla cookies `Secure` do Better Auth e a validação de origem confiável/CSRF do Spotify (`getTrustedAppOrigin()` em `src/lib/spotify/origin.ts`). Origem divergente quebra login e mutações/OAuth do Spotify. |
| `AUTH_IP_HEADER` | Configuração de segurança | Recomendada atrás de proxy reverso | Nome do cabeçalho sobrescrito pelo proxy (ex.: `x-real-ip`) | Sem ela, o rate limit do login pode contar pelo IP do proxy. Com ela mal configurada (não sobrescrita pelo proxy), clientes podem forjar IP. |
| `KAIRO_API_URL` | Configuração | Para Agenda/Tarefas (F1, F3, F4) | URL base do kairo sem `/api/v1` (ex.: `https://kairo.exemplo.com`) | Vazia: o app sobe normalmente e chamadas ao kairo retornam `not_configured`. |
| `KAIRO_API_TOKEN` | Segredo crítico | Para Agenda/Tarefas (F1, F3, F4) | Token gerado no kairo com escopo `"leitura e conclusão"` | Rotação: gerar novo token no kairo, atualizar `.env`, reiniciar `app` (`docker compose up -d --no-build --wait app`), validar leitura/conclusão e revogar o token antigo no kairo. |
| `OPEN_METEO_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://api.open-meteo.com` | Sem segredo. |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Configuração / Segredo crítico | Para Spotify (F8) | Credenciais do app no Spotify Developer Dashboard | Vazias: app sobe e painel informa Spotify não configurado. Rotação do secret: regenerar no Dashboard, atualizar `.env` e reiniciar `app`. |
| `SPOTIFY_REDIRECT_URI` | Configuração crítica | Para Spotify (F8) | `https://<domínio>/api/spotify/auth/callback` (HTTPS obrigatório em produção; `localhost` proibido) | Deve corresponder exatamente ao URI registrado no Spotify Developer Dashboard e à origem de `BETTER_AUTH_URL`. |
| `SPOTIFY_TOKEN_ENCRYPTION_KEY` | Segredo crítico | Para Spotify (F8) | `openssl rand -base64 32` (32 bytes em base64/base64url ou 64 chars hex; **separada** de `BETTER_AUTH_SECRET`, ADR 0002) | Cifra `access_token_enc` e `refresh_token_enc` em `spotify_connections` via AES-256-GCM (`src/lib/spotify/crypto.ts`). **Caso de borda:** se perdida ou trocada sem manter a anterior, o banco ainda restaura, mas `decryptToken` lança `SpotifyCryptoError` (`"Falha ao decifrar token"`); o app continua saudável e o usuário precisa reconectar o Spotify via OAuth. |
| `SPOTIFY_ACCOUNTS_URL`, `SPOTIFY_API_URL` | Configuração | Não (deixar vazias em produção) | Em `NODE_ENV=production`, qualquer valor diferente de `https://accounts.spotify.com` / `https://api.spotify.com` desabilita a integração (`src/lib/spotify/config.ts`) | Manter vazias em produção. |
| `WINDY_EMBED_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://embed.windy.com/embed.html` e configura CSP `frame-src` em `next.config.ts` | Qualquer origem não oficial em produção lança `WindyConfigError` (`src/lib/windy/config.ts`). |
| `SKOPIA_USER_EMAIL`, `SKOPIA_USER_PASSWORD` | Credencial efêmera | Apenas na execução de `tools/create-user.mjs` | E-mail do dono + senha de 12 a 128 caracteres lida via `read -s` | **Nunca** gravar no `.env` nem no histórico do shell. Executar novamente `tools/create-user.mjs` com o mesmo e-mail redefine a senha e encerra todas as sessões abertas. |
| `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST` | Proibidas em produção | **Nunca definir** | Apenas testes automatizados | Enfraquecem validações de origem do Spotify/Windy ou ativam hooks de teste. |

- **Preservação e recuperação de segredos:**
  - Regra de ouro: o backup do PostgreSQL **não** contém os segredos do `.env` (contém apenas os tokens do Spotify já cifrados com `SPOTIFY_TOKEN_ENCRYPTION_KEY` e o hash da senha do usuário). Sem o cofre de segredos, uma restauração em servidor novo não reativa Spotify nem kairo automaticamente.
  - Guardar uma cópia cifrada de todos os segredos críticos (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `KAIRO_API_TOKEN`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, além da senha do usuário único) em gerenciador de senhas / cofre pessoal fora do servidor e fora do Git.
  - No host de produção, `.env` tem permissão `600`, pertence apenas ao usuário operacional e nunca é versionado nem copiado em claro para diretórios públicos.
  - Regra sobre `.fabrica/producao.txt`: reforçar que hosts e literais de produção permanecem fora do alcance das etapas de agente.

### 5. Backup e restauração verificáveis do PostgreSQL
Documentar comandos prontos e verificáveis contra o serviço `db` do `compose.yaml` (`postgres:19-alpine`):

- **Backup lógico (formato customizado comprimido):**
  - Diretório local restrito (`install -d -m 700 /caminho/backups/skopia` ou equivalente local nos testes).
  - Comando:
    ```sh
    set -o pipefail
    docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' \
      > "$BACKUP_FILE"
    chmod 600 "$BACKUP_FILE"
    ```
  - **Verificação imediata obrigatória** (sem a qual o backup é considerado inválido e o deploy deve ser abortado):
    1. Conferir que o arquivo existe e tem tamanho maior que zero (`test -s "$BACKUP_FILE"`).
    2. Gerar checksum (`sha256sum "$BACKUP_FILE" > "$BACKUP_FILE.sha256"`).
    3. Validar leitura do índice/TOC do arquivo customizado: `docker compose exec -T db pg_restore --list < "$BACKUP_FILE" > /dev/null`.
  - **Cópia externa e retenção:** copiar o `.dump` e o `.sha256` para destino fora do servidor (cifrado em trânsito e em repouso, pois o dump contém sessões, e-mail/hash de senha, preferências e tokens Spotify cifrados), mantendo retenção mínima sugerida (ex.: últimos 7 backups diários + 4 semanais + snapshot pré-deploy).

- **Teste periódico de restauração (sem afetar o banco ativo):**
  - Validar o `.dump` restaurando-o num banco temporário isolado (`skopia_restore_check`) no container `db`:
    1. Conferir `sha256sum -c "$BACKUP_FILE.sha256"`.
    2. Criar o banco temporário limpo: `docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS skopia_restore_check;" -c "CREATE DATABASE skopia_restore_check;"'`.
    3. Restaurar: `docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d skopia_restore_check --no-owner --no-privileges --exit-on-error' < "$BACKUP_FILE"`.
    4. Conferir presença das tabelas e contagens mínimas (`"user"`, `user_preferences`, `productivity_timers`, `spotify_connections`, `drizzle.__drizzle_migrations`).
    5. Remover o banco temporário: `docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS skopia_restore_check;"'`.

- **Restauração completa no banco ativo (recuperação de desastre ou reversão de dados):**
  1. Validar `sha256sum -c` e `pg_restore --list` no arquivo escolhido **antes** de parar ou limpar qualquer coisa.
  2. Parar o container `app` (`docker compose stop app`) para encerrar escritas e conexões da aplicação.
  3. Se o banco atual ainda responder, tirar um backup de segurança pré-restauração (`skopia-pre-restore-<timestamp>.dump`) para permitir voltar atrás caso o arquivo restaurado seja o errado.
  4. Limpar integralmente os schemas `public` e `drizzle` do banco alvo (evitando sobras de tabelas, colunas ou registros em `drizzle.__drizzle_migrations` criados depois do backup):
     ```sh
     docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;"'
     ```
  5. Restaurar o arquivo validado com falha imediata em caso de erro:
     ```sh
     docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges --exit-on-error' < "$BACKUP_FILE"
     ```
  6. Conferir tabelas e `drizzle.__drizzle_migrations` via `psql`.
  7. Subir novamente a aplicação (`docker compose up -d --no-build --wait app`) e executar o checklist pós-restauração:
     - `curl -fsS http://127.0.0.1:3000/api/health` retorna HTTP `200` com `{"status":"ok","database":"ok"}`.
     - Login funciona com o usuário único restaurado; preferências (`user_preferences`) e timers (`productivity_timers`) estão íntegros.
     - Se a `SPOTIFY_TOKEN_ENCRYPTION_KEY` do ambiente for a mesma da época do backup, a conexão Spotify continua operacional; caso a chave tenha mudado, desconectar e reconectar o Spotify pelo OAuth.
  - **Recuperação em host novo (volume `skopia-pgdata` ausente):** subir apenas `db` (`make db-up`), restaurar o `.dump` usando os passos 4–6 acima (com o `.env` recuperado do cofre de segredos), e então subir `app` com `make up` (o `migrate` confere `drizzle.__drizzle_migrations` e aplica apenas migrações eventualmente mais novas que o backup).

### 6. Compatibilidade de migrações do banco
Documentar de forma objetiva como o skopia gerencia evolução de schema (ADR 0002, ADR 0005, `scripts/migrate.ts`, `drizzle/`):
- **Mecânica atual:** o `drizzle-orm/postgres-js/migrator` (executado por `node tools/migrate.mjs` no serviço `migrate`) é **somente para frente (*forward-only*)** — não existem *down migrations* automáticas. O histórico fica em `drizzle.__drizzle_migrations` (`hash`, `created_at`) e cada entrada de `drizzle/meta/_journal.json` tem um carimbo `when`. O migrador só executa migrações cujo `when` é estritamente maior que o último `created_at` registrado no banco.
- **Consequência operacional para rollback:** quando uma imagem anterior (com pasta `drizzle/` contendo apenas migrações antigas) roda `migrate` contra um banco que já tem uma migração mais nova aplicada, o `migrate` **não falha e não reverte nada** (no-op). Portanto, o sucesso de um rollback sem restaurar o banco depende inteiramente de o código anterior continuar compatível com o schema novo.
- **Padrão obrigatório — *Expand and Contract*:**
  - **Migrações retrocompatíveis (preferencial, dispensam restauração de banco em rollback):** adicionar tabela nova; adicionar coluna **nulável** ou com `DEFAULT` seguro (padrão do ADR 0005 em `user_preferences`, sem `pgEnum`); adicionar índice que não quebre consultas existentes.
  - **Migrações incompatíveis / destrutivas (exigem duas releases ou janela de rollback com restauração de backup):** `DROP TABLE`, `DROP COLUMN`, `RENAME COLUMN/TABLE`, alterar tipo de coluna de forma incompatível, adicionar `NOT NULL` ou `UNIQUE`/`CHECK` que o código anterior não preenche/respeita.
  - **Regra para mudanças destrutivas:** sempre que possível, dividir em duas releases: (1) *Expand* — código para de ler/escrever a coluna antiga ou passa a gravar em ambos os formatos; (2) *Contract* — só após a release anterior estar estável em produção, remover a coluna/tabela antiga numa migração posterior. Quando uma mudança incompatível não puder ser evitada, registrar explicitamente na SPEC/PR que o rollback exige o **Cenário 2 (restauração de backup pré-deploy)**.
- **Regra de imutabilidade:** nunca editar nem apagar arquivos `.sql` já aplicados em `drizzle/` nem editar `drizzle/meta/_journal.json` retroativamente; toda correção entra como nova migração gerada por `make db-generate`.

### 7. Procedimento de rollback da aplicação
Documentar árvore de decisão clara e comandos exatos para os três cenários:

| Cenário | Quando usar | Banco restaurado? | Procedimento resumido |
|---|---|---|---|
| **Cenário 1 — Rollback só de aplicação** | Release nova sem migração ou apenas com migrações retrocompatíveis (*expand*), sem corrupção lógica de dados | Não | 1. Identificar a tag preservada antes do deploy (`docker images skopia`).<br>2. Retaguear para `skopia:local`: `docker tag skopia:rollback-<tag> skopia:local`.<br>3. Reverter o `.env` caso alguma variável tenha sido alterada de forma incompatível.<br>4. Subir sem rebuild: `docker compose up -d --no-build --wait app` (o serviço `migrate` conclui em no-op pois o banco já está igual ou à frente; o `app` sobe com a imagem anterior e aguarda o healthcheck).<br>5. Executar checklist pós-rollback. |
| **Cenário 2 — Rollback coordenado (aplicação + banco)** | Release nova aplicou migração incompatível/destrutiva, ou falhou no meio deixando dados corrompidos | Sim (backup pré-deploy) | 1. Parar `app`: `docker compose stop app`.<br>2. Restaurar o backup pré-deploy usando o procedimento de restauração limpa da seção 5 (limpando schemas `public` e `drizzle` + `pg_restore --exit-on-error`).<br>3. Retaguear imagem anterior: `docker tag skopia:rollback-<tag> skopia:local` e reverter `.env` se alterado.<br>4. Subir sem rebuild: `docker compose up -d --no-build --wait app` (`migrate` valida que o banco está alinhado ao `drizzle/` da imagem anterior e `app` sobe saudável).<br>5. Executar checklist pós-rollback e registrar o RPO (dados gravados entre o backup pré-deploy e o rollback foram descartados). |
| **Cenário 3 — Fallback por rebuild via Git** | A imagem `skopia:rollback-<tag>` foi removida/expurgada do cache local do Docker | Conforme Cenário 1 ou 2 | 1. Se houver incompatibilidade de schema, parar `app` e restaurar o backup pré-deploy (passos 1–2 do Cenário 2).<br>2. Fazer `git checkout <commit-ou-tag-anterior>` e restaurar `.env` se necessário.<br>3. Rodar `make up` (reconstrói `skopia:local` a partir do código anterior e sobe `migrate` + `app`).<br>4. Executar checklist pós-rollback. |

- **Checklist pós-rollback obrigatório:**
  1. Confirmar imagem ativa do container `app` (`docker inspect --format '{{.Image}}' $(docker compose ps -q app)` bate com o ID da tag `skopia:rollback-<tag>`).
  2. Confirmar saúde (`curl -fsS http://127.0.0.1:3000/api/health` e `https://<domínio>/api/health` → HTTP `200`, `{"status":"ok","database":"ok"}`).
  3. Conferir `docker compose ps` e `docker compose logs --tail=50 migrate app` sem erros críticos.
  4. Testar login e carregamento do carrossel/preferências.

### 8. Validação prática local antes do merge (sem tocar em produção)
Na etapa de implementação (`/fabrica:implementar`), os comandos escritos em `docs/runbook.md` devem ser validados na prática contra o `compose.yaml` local do repositório (usando apenas valores de exemplo de `.env.example`, **nunca** tocando em produção nem em hosts de `.fabrica/producao.txt`), com limpeza de artefatos temporários ao final e evidências registradas na entrega/PR:
1. **Ciclo de backup e restauração:** subir a pilha local (`make up`), criar um usuário de teste via `tools/create-user.mjs` e gravar um registro em `user_preferences`; executar o comando de backup do runbook (`pg_dump -Fc`), validar `test -s`, `sha256sum` e `pg_restore --list`; executar o teste de restauração no banco temporário `skopia_restore_check` conferindo as contagens e apagando o banco temporário; simular alteração/perda de dados + criação de uma tabela extra (simulando objeto de migração futura); executar o procedimento de restauração completa do runbook (parar `app`, limpar `public` e `drizzle`, `pg_restore --exit-on-error`, subir `app`); confirmar que o dado original voltou intacto, que a tabela extra foi removida e que `GET /api/health` responde `200 {"status":"ok","database":"ok"}`.
2. **Ciclo de rollback da aplicação:** com a pilha local no ar, registrar o ID da imagem `skopia:local` (versão A) e preservá-la com `docker tag skopia:local skopia:rollback-teste-a`; gerar uma segunda imagem simulada (versão B, distinta no ID de imagem, ex.: com rótulo Docker adicional temporário ou segundo build local sem alterar arquivos versionados, como `docker build --build-arg NODE_VERSION=$(cat .nvmrc) --label skopia.release=b -t skopia:local .`) e subir a versão B com `docker compose up -d --no-build --wait app`; confirmar troca do ID da imagem em execução para B e `GET /api/health` `200`; inserir uma linha sintética futura em `drizzle.__drizzle_migrations` (ou testar também o caminho no-op do `migrate`) e executar o comando exato de rollback do Cenário 1 (`docker tag skopia:rollback-teste-a skopia:local && docker compose up -d --no-build --wait app`); confirmar que o ID da imagem em execução voltou exatamente para A, que `migrate` concluiu com código `0` e que `GET /api/health` retornou `200 {"status":"ok","database":"ok"}`; ao final, restaurar o banco/ambiente local limpo e remover a tag temporária `skopia:rollback-teste-a` e arquivos temporários de dump fora do repositório.

## Telas
nenhuma (Interface: não)

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Existe `docs/runbook.md` em português cobrindo topologia e pré-requisitos, deploy manual (inicial e atualização), inventário e preservação de segredos, backup e restauração verificáveis do PostgreSQL, compatibilidade de migrações e rollback da aplicação; `README.md` referencia `docs/runbook.md` de forma clara. | manual — leitura de `docs/runbook.md` e `README.md` conferindo todas as seções e o link relativo funcionando. |
| CA2 | O procedimento de deploy manual em `docs/runbook.md` é fiel à pilha real do repositório (`compose.yaml`, `Dockerfile`, `Makefile`, `.nvmrc`, `tools/migrate.mjs`, `tools/create-user.mjs`, `GET /api/health`) atrás de proxy reverso HTTPS, cobre primeiro deploy e atualização, bloqueia o deploy se o backup pré-deploy falhar, orienta a criação do usuário único sem expor a senha no histórico do shell, consolida os passos operacionais das SPECs anteriores e alerta contra variáveis de teste em produção. | manual — leitura cruzada de `docs/runbook.md` com `compose.yaml`, `Dockerfile`, `Makefile`, `src/proxy.ts`, `src/lib/auth/index.ts`, `src/lib/spotify/config.ts`, `src/lib/windy/config.ts` e `src/app/api/health/route.ts`. |
| CA3 | O inventário de segredos em `docs/runbook.md` cobre 100% das variáveis de ambiente de produção usadas no código e no `compose.yaml` (`POSTGRES_*`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `AUTH_IP_HEADER`, `KAIRO_API_URL`, `KAIRO_API_TOKEN`, `OPEN_METEO_URL`, `SPOTIFY_*`, `WINDY_EMBED_URL` e as efêmeras `SKOPIA_USER_EMAIL`/`SKOPIA_USER_PASSWORD`), especificando geração, armazenamento fora do Git e do banco, impacto de perda/rotação (incluindo `POSTGRES_PASSWORD` em volume já inicializado, `BETTER_AUTH_SECRET` e `SPOTIFY_TOKEN_ENCRYPTION_KEY`) e procedimento de rotação. | manual — conferência cruzada com `.env.example`, `compose.yaml` e busca por `process.env` em `src/` e `scripts/`. |
| CA4 | Os procedimentos de backup e restauração do PostgreSQL em `docs/runbook.md` trazem comandos completos usando `pg_dump -Fc --no-owner --no-privileges`, verificação imediata (`test -s`, `sha256sum`, `pg_restore --list`), permissão/retenção/cópia externa cifrada, teste periódico em banco temporário (`skopia_restore_check`) e restauração completa em banco ativo com parada do `app`, backup pré-sobrescrita, limpeza dos schemas `public` e `drizzle`, `pg_restore --exit-on-error`, reinício e checklist pós-restauração (incluindo recuperação em host novo). | manual — leitura de `docs/runbook.md` + validação prática em CA7. |
| CA5 | As diretrizes de compatibilidade de migrações em `docs/runbook.md` documentam o funcionamento *forward-only* do Drizzle (`tools/migrate.mjs`, `drizzle/meta/_journal.json`, `drizzle.__drizzle_migrations`), diferenciam migrações retrocompatíveis (*expand-and-contract*, ADR 0005) de mudanças destrutivas/incompatíveis, definem imutabilidade de arquivos já aplicados em `drizzle/` e ligam explicitamente o tipo de migração ao cenário de rollback aplicável. | manual — conferência cruzada com `scripts/migrate.ts`, `drizzle/meta/_journal.json`, `src/db/schema.ts` e ADRs 0002 e 0005. |
| CA6 | O procedimento de rollback em `docs/runbook.md` apresenta árvore de decisão e comandos exatos para os três cenários (rollback só de aplicação com retagueamento de imagem preservada, rollback coordenado com restauração limpa do backup pré-deploy e registro de RPO, e fallback por rebuild via Git) mais o checklist pós-rollback (`docker inspect`, `/api/health`, logs e login). | manual — leitura de `docs/runbook.md` + validação prática em CA8. |
| CA7 | Os comandos exatos de backup, validação (`pg_restore --list`), teste em banco temporário (`skopia_restore_check`) e restauração completa após perda/mutação simulada de dados e tabela extra são executados localmente contra o `compose.yaml` (`postgres:19-alpine`), recuperando os dados originais sem resíduos da tabela extra e devolvendo `GET /api/health` com HTTP `200` (`{"status":"ok","database":"ok"}`), com evidências registradas na entrega/PR. | manual — execução local contra o Docker Compose do repositório durante `/fabrica:implementar`, sem tocar em produção, com evidências (comandos e saídas) registradas no PR. |
| CA8 | O procedimento de rollback da aplicação (taguear versão A → subir versão B distinta → executar rollback para A com `docker tag` + `docker compose up -d --no-build --wait app`, inclusive com verificação de no-op do serviço `migrate`) é executado localmente contra o `compose.yaml`, comprovando troca do ID de imagem ativa A → B → A, saída `0` do `migrate` e `GET /api/health` com HTTP `200` (`{"status":"ok","database":"ok"}`), com evidências registradas na entrega/PR. | manual — execução local contra o Docker Compose do repositório durante `/fabrica:implementar`, sem tocar em produção, com evidências (comandos e saídas) registradas no PR. |
| CA9 | Nenhuma credencial real, arquivo `.env` nem host/literal de `.fabrica/producao.txt` é adicionado ao repositório, e `make lint` e `make test` passam verdes na branch. | automatizado + manual — execução de `make lint` e `make test` + revisão do `git diff` contra `.fabrica/producao.txt`. |

## Fora de escopo
- Executar o deploy produtivo real, provisionar VPS/domínio/TLS ou cadastrar credenciais reais de kairo, Spotify, Windy e usuário único em produção (escopo da issue #52).
- Homologação integrada no dispositivo físico iPhone 8 em modo standalone e desligamento do Focus Dock (escopo da issue #53).
- Criar scripts automatizados de backup/restore, agendamento de cron em servidor, alteração do `compose.yaml`, do `Dockerfile`, do `Makefile` ou automação de CI/CD para deploy contínuo (o PRD veda deploy automático por merge na `main`).
- Suporte a provedores específicos de nuvem gerenciada ou deploy sem Docker/Compose.
- Alterar o comportamento de código de autenticação, migrações ou integrações existentes.

## Desenho técnico
**Arquivos e módulos:**
- **Criar:** `docs/runbook.md` — runbook operacional completo cobrindo topologia, deploy manual (inicial e atualização), inventário/preservação/rotação de segredos, backup e restauração do PostgreSQL, compatibilidade de migrações e rollback da aplicação.
- **Alterar:** `README.md` — incluir referência direta para `docs/runbook.md` na seção operacional / "Como rodar", mantendo intactas as seções existentes de desenvolvimento e integrações.
- **Não alterar:** `compose.yaml`, `Dockerfile`, `Makefile`, `.env.example`, `scripts/*`, `src/*`, `drizzle/*`. Nenhum arquivo de runtime ou empacotamento é criado ou alterado, portanto `Dockerfile` e build `standalone` não precisam de ajuste.

**Dados:** nenhuma alteração de schema, tabela ou migração em `src/db/schema.ts` ou `drizzle/`. O runbook documenta e opera sobre as tabelas já existentes (`user`, `session`, `account`, `verification`, `user_preferences`, `productivity_timers`, `spotify_connections`, `spotify_oauth_states` e `drizzle.__drizzle_migrations`).

**Interfaces:** nenhuma nova rota, endpoint, componente ou função pública. O runbook consome apenas interfaces operacionais já existentes:
- Alvos do `Makefile`: `make up`, `make down`, `make db-up`.
- Serviços do `compose.yaml`: `db` (`postgres:19-alpine`), `migrate` (`node tools/migrate.mjs`), `app` (`node server.js`, `127.0.0.1:3000`).
- Utilitário empacotado na imagem: `node tools/create-user.mjs` (`SKOPIA_USER_EMAIL`, `SKOPIA_USER_PASSWORD`).
- Endpoint de saúde: `GET /api/health` (`200 {"status":"ok","database":"ok"}` ou `503 {"status":"error","database":"unavailable"}`).
- Utilitários do container `db`: `pg_dump`, `pg_restore`, `psql`, `pg_isready`.

**Decisões:**
- **Topologia de deploy do runbook** *(recomendação da triagem)*: documentar o deploy manual baseado na pilha já versionada em `compose.yaml` + `Dockerfile` + `Makefile` (`make up`, serviço `migrate`, healthcheck `/api/health`) atrás de um proxy reverso HTTPS, porque é a arquitetura já implementada no repositório (`compose.yaml`, `.env.example` e `README.md`). Alternativa descartada: documentar deploy sem Docker/Compose ou atrelado a um provedor específico.
- **Localização da documentação** *(recomendação da triagem)*: criar um runbook dedicado em `docs/runbook.md` e referenciá-lo no `README.md`, seguindo a convenção de documentação do repositório (`docs/prd.md`, `docs/design.md`, `docs/adr/`). Alternativa descartada: concentrar todo o runbook no `README.md`.
- **Validação prática sem tocar em produção** *(recomendação da triagem)*: validar os procedimentos de backup, restauração e rollback localmente contra o Docker Compose do repositório, mantendo o deploy produtivo e as credenciais reais fora desta issue (escopo de #52, conforme `docs/prd.md`). Alternativa descartada: deixar a validação apenas teórica ou acoplá-la ao deploy produtivo.
- **Formato de backup e restauração limpa de schemas**: usar `pg_dump -Fc --no-owner --no-privileges` (formato customizado comprimido, verificável com `pg_restore --list`) e, na restauração completa do banco ativo, limpar os schemas `public` e `drizzle` antes de rodar `pg_restore --no-owner --no-privileges --exit-on-error`, porque isso garante remoção de tabelas/migrações posteriores ao backup sem deixar resíduos em `drizzle.__drizzle_migrations`. Alternativa descartada: dump SQL plano (`psql`) ou apenas `pg_restore --clean --if-exists` sem limpar objetos criados depois do backup, que deixaria tabelas/registros extras de uma migração posterior.
- **Rollback da aplicação por preservação de tag Docker sem alterar `compose.yaml`/`Makefile`**: preservar a imagem anterior com `docker tag skopia:local skopia:rollback-<timestamp>-<sha>` antes de cada `make up`, reverter com `docker tag skopia:rollback-<...> skopia:local && docker compose up -d --no-build --wait app` e documentar rebuild via `git checkout` como fallback, porque mantém o escopo 100% documental (`Tipo: docs`) e os comandos totalmente explícitos sem criar abstrações de infra antes da #52. Alternativa descartada: parametrizar `compose.yaml` e adicionar alvos novos ao `Makefile` nesta issue documental.
- **Política de migrações *expand-and-contract***: adotar migrações aditivas e retrocompatíveis como padrão (alinhado ao ADR 0005 e ao caráter *forward-only* do migrador do Drizzle), separando mudanças destrutivas em release posterior ou exigindo rollback coordenado com backup pré-deploy. Alternativa descartada: escrever scripts manuais de *down migration* para cada migração Drizzle, o que aumenta risco de perda de dados e não é suportado nativamente pelo `drizzle-orm/postgres-js/migrator`.

**Fontes da documentação:**
- `postgres:19-alpine` (PostgreSQL 19, conforme `compose.yaml`) — documentação oficial do PostgreSQL sobre `pg_dump` (`-Fc`, `--no-owner`, `--no-privileges`) e `pg_restore` (`--list`, `--clean`, `--if-exists`, `--exit-on-error`), consultada via web; volume `/var/lib/postgresql` confirmado no `compose.yaml`.
- `drizzle-orm` `0.45.4` (conforme `package.json`, `scripts/migrate.ts`, `drizzle/meta/_journal.json`) — documentação oficial do Drizzle ORM sobre `drizzle-orm/postgres-js/migrator` (`drizzle.__drizzle_migrations`, comportamento *forward-only* baseado em `created_at`/`when`), consultada via web (versão exata `0.45.4` não confirmada na página geral; comportamento verificado na prática durante CA7/CA8).
- `better-auth` `1.7.27` (conforme `package.json` e `src/lib/auth/index.ts`) — documentação oficial do Better Auth sobre proxy reverso, `BETTER_AUTH_URL`, cookies `Secure`, `BETTER_AUTH_SECRET` e cabeçalhos de IP (`AUTH_IP_HEADER`), consultada via web e conferida no código local (`src/lib/auth/index.ts`).
- `docker` `29.10.1` e `docker compose` `v5.8.1` — versões instaladas no ambiente local; comportamento de `depends_on`, `pull_policy: never`, `--no-build`, `--wait` conferido contra `compose.yaml` e `Makefile` do repositório.

**ADR:** nenhum (esta issue documenta e valida a operação da arquitetura já definida nos ADRs 0001, 0002, 0005 e 0006, sem introduzir nova decisão arquitetural).

## Testes
- **Checagens automatizadas do repositório:** rodar `make lint` e `make test` após as edições em `docs/runbook.md` e `README.md` para garantir que nada no repositório foi quebrado (CA9).
- **Conferência documental cruzada (CA1–CA6, CA9):** revisar `docs/runbook.md`, `README.md` e `git diff` contra `compose.yaml`, `Dockerfile`, `Makefile`, `.env.example`, `src/proxy.ts`, `src/lib/auth/index.ts`, `src/lib/spotify/*`, `src/lib/windy/config.ts`, `scripts/migrate.ts`, `scripts/create-user.ts` e `.fabrica/producao.txt`.
- **Validação prática local de backup e restauração (CA7):** executar contra o `compose.yaml` local (`postgres:19-alpine`) os comandos exatos de `docs/runbook.md`:
  1. Subir pilha local (`make up`), criar usuário de teste (`tools/create-user.mjs`) e gravar preferência em `user_preferences`.
  2. Gerar backup (`pg_dump -Fc`), validar `test -s`, `sha256sum` e `pg_restore --list`.
  3. Executar teste de restauração em `skopia_restore_check`, conferir contagens das tabelas e remover `skopia_restore_check`.
  4. Alterar/apagar dados no banco ativo e criar uma tabela extra simulando schema posterior; rodar a restauração completa do runbook (`stop app`, limpar `public` e `drizzle`, `pg_restore --exit-on-error`, subir `app`).
  5. Confirmar recuperação exata dos dados, ausência da tabela extra e HTTP `200 {"status":"ok","database":"ok"}` em `GET /api/health`.
- **Validação prática local de rollback (CA8):** executar contra o `compose.yaml` local os comandos exatos de `docs/runbook.md`:
  1. Preservar imagem atual `skopia:local` (versão A) com `docker tag skopia:local skopia:rollback-teste-a` e registrar seu Image ID.
  2. Construir imagem local distinta (versão B, via `--label` temporário no `docker build` sem modificar arquivos do repositório) e subir versão B com `docker compose up -d --no-build --wait app`, confirmando Image ID B e `/api/health` `200`.
  3. Testar rollback para A (`docker tag skopia:rollback-teste-a skopia:local && docker compose up -d --no-build --wait app`), inclusive validando que o serviço `migrate` conclui com código `0` mesmo com `drizzle.__drizzle_migrations` contendo uma entrada de migração mais nova (no-op seguro).
  4. Confirmar Image ID de volta para A, `/api/health` `200` e limpar tags/dumps temporários e registros sintéticos de teste.

## Passos de produção
nenhum (esta issue entrega apenas documentação operacional validada localmente; a execução do primeiro deploy produtivo, a configuração do proxy reverso e o provisionamento dos segredos reais são escopo da issue #52).

## Riscos e dúvidas
- **Proxy reverso definitivo em produção:** o runbook define os requisitos agnósticos de proxy reverso HTTPS (`Host`, `X-Forwarded-Proto`, `X-Forwarded-Host`, sobrescrita de `AUTH_IP_HEADER` e encaminhamento para `127.0.0.1:3000`); os arquivos concretos do proxy escolhido no servidor real serão configurados na #52.
- **Política de reinício de containers no host:** o `compose.yaml` atual não declara `restart: unless-stopped` nos serviços `db` e `app` (para não interferir no uso local); o runbook registra essa observação para que a #52 decida se adiciona overlay de produção ou política de reinício no servidor real.
- **Volume `skopia-pgdata` durante validação local:** a validação prática de CA7 e CA8 mexe no banco local do `compose.yaml`; o implementador deve evitar interferir em dados locais pré-existentes (ex.: fazendo backup prévio ou usando um volume/projeto isolado via `COMPOSE_PROJECT_NAME` e removendo os recursos temporários ao final).

## Histórico
- 2026-12-06: criação.
