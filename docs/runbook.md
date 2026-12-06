# Runbook operacional do skopia

Guia operacional para implantar, manter, fazer backup, restaurar e reverter o **skopia** em produção sobre a pilha Docker Compose versionada no repositório. Todos os domínios, e-mails e caminhos de backup abaixo são fictícios (ex.: `https://skopia.exemplo.com`, `https://kairo.exemplo.com`, `voce@exemplo.com`); substitua pelos valores reais apenas no servidor de produção e nunca versionados no Git.

## Sumário

1. [Topologia e pré-requisitos de produção](#1-topologia-e-pré-requisitos-de-produção)
2. [Deploy manual](#2-deploy-manual)
3. [Inventário, preservação e rotação de segredos](#3-inventário-preservação-e-rotação-de-segredos)
4. [Backup e restauração verificáveis do PostgreSQL](#4-backup-e-restauração-verificáveis-do-postgresql)
5. [Compatibilidade de migrações do banco](#5-compatibilidade-de-migrações-do-banco)
6. [Procedimento de rollback da aplicação](#6-procedimento-de-rollback-da-aplicação)

---

## 1. Topologia e pré-requisitos de produção

### Pilha versionada

O deploy manual usa diretamente os artefatos do repositório: `compose.yaml`, `Dockerfile`, `Makefile` e `.nvmrc` (Node 26). O `compose.yaml` define três serviços:

| Serviço | Imagem / comando | Rede e persistência | Papel operacional |
|---|---|---|---|
| `db` | `postgres:19-alpine` | Publicado apenas em `127.0.0.1:${POSTGRES_PORT:-5432}:5432`; volume persistente `skopia-pgdata` montado em `/var/lib/postgresql` (convenção do PostgreSQL 18+) | Banco relacional principal. Healthcheck via `pg_isready -h 127.0.0.1`. Nunca exposto na rede externa. |
| `migrate` | `skopia:local` (`pull_policy: never`), executando `node tools/migrate.mjs` | Rede interna do Compose; `restart: "no"` | Empacota `scripts/migrate.ts` (via `esbuild` no `Dockerfile`). Roda após `db` ficar saudável, aplica as migrações pendentes de `drizzle/` e encerra. |
| `app` | `skopia:local` (construída com `NODE_VERSION` do `.nvmrc`), executando `node server.js` (`.next/standalone`) como usuário `node` | Publicado apenas em `127.0.0.1:3000:3000` | Aplicação Next.js. Só sobe após `db` saudável e `migrate` concluído com sucesso (`service_completed_successfully`). Possui `HEALTHCHECK` nativo consultando `GET http://127.0.0.1:3000/api/health` (espera HTTP `200` com `{"status":"ok","database":"ok"}`). |

> **Observação sobre política de reinício:** o `compose.yaml` versionado não declara `restart: unless-stopped` em `db` e `app` para não interferir no uso local. Ao preparar o servidor de produção, avalie adicionar um arquivo de override local (fora do Git) ou unidade de sistema para subir/reiniciar a pilha após reboot do host.

### Requisitos do proxy reverso HTTPS

Coloque um proxy reverso com TLS/HTTPS (ex.: Caddy ou Nginx) na frente de `http://127.0.0.1:3000`, atendendo o domínio público do skopia (ex.: `https://skopia.exemplo.com`):

1. **Encaminhamento de cabeçalhos de origem:** envie `Host`, `X-Forwarded-Proto: https` e `X-Forwarded-Host` coerentes com `BETTER_AUTH_URL`.
2. **Sobrescrita do cabeçalho de IP do cliente:** configure o proxy para **sobrescrever** (nunca anexar nem repassar sem validação) o cabeçalho definido em `AUTH_IP_HEADER` (ex.: `X-Real-IP`) com o endereço IP real da conexão TCP do cliente. O limite de tentativas de login em `src/lib/auth/index.ts` (5 tentativas a cada 60 s em memória em `/sign-in/email`) depende desse cabeçalho; confiar num valor enviado pelo navegador permite falsificação de IP.
3. **Rotas sem cache agressivo:** mantenha acessíveis e sem cache agressivo no proxy:
   - `/api/auth/*` (autenticação Better Auth)
   - `/api/health` (healthcheck e monitoramento)
   - Ativos públicos da PWA liberados no matcher de `src/proxy.ts`: `/manifest.webmanifest`, `/favicon.ico` e `/icons/*` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `icon.svg`).

### Pré-requisitos no host

- Docker Engine e Docker Compose v2+ (`docker compose version`)
- `make`, `git`, `openssl`, `curl` e `sha256sum`
- Cofre pessoal / gerenciador de senhas para guarda dos segredos fora do servidor e fora do Git
- Armazenamento externo cifrado (fora do host de produção) para cópia dos arquivos de backup

> **Importante antes de rodar `docker compose` diretamente:** o `compose.yaml` exige `NODE_VERSION` (que o `Makefile` exporta automaticamente a partir do `.nvmrc`). Antes de executar qualquer comando `docker compose ...` fora do `make` numa sessão de terminal, exporte a variável uma vez:
> ```sh
> export NODE_VERSION="$(cat .nvmrc)"
> ```

---

## 2. Deploy manual

Não há deploy automático por push na `main`. Toda implantação ou atualização é executada manualmente a partir de um commit ou tag aprovado da `main`.

### 2.1 Primeiro deploy (ambiente limpo)

1. **Clonar o repositório** no commit ou tag aprovado da `main`:
   ```sh
   git clone <url-do-repositorio> skopia
   cd skopia
   git checkout <commit-ou-tag-aprovado>
   ```
2. **Criar o arquivo `.env` fora do Git** com permissão restrita:
   ```sh
   cp .env.example .env
   chmod 600 .env
   ```
   Preencha todas as variáveis obrigatórias e os segredos de produção seguindo a [Seção 3](#3-inventário-preservação-e-rotação-de-segredos).
3. **Conferir ausência de variáveis de teste/E2E:** verifique no `.env` e no ambiente do shell que **nenhuma** variável exclusiva de teste está definida (`SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL`).
4. **Subir a pilha completa** (`db`, `migrate` e `app`) aguardando todos os healthchecks:
   ```sh
   make up
   ```
   O alvo `make up` exporta `NODE_VERSION` do `.nvmrc` e executa `docker compose up -d --build --wait`.
5. **Taguear a imagem inicial** como referência de release:
   ```sh
   docker tag skopia:local "skopia:release-$(git rev-parse --short HEAD)"
   ```
6. **Criar o usuário único** sem gravar a senha no histórico do shell (senha entre 12 e 128 caracteres):
   ```sh
   export NODE_VERSION="$(cat .nvmrc)"
   read -s SKOPIA_USER_PASSWORD && echo
   export SKOPIA_USER_PASSWORD
   SKOPIA_USER_EMAIL="voce@exemplo.com" \
     docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs
   unset SKOPIA_USER_PASSWORD
   ```
   > Nunca grave `SKOPIA_USER_EMAIL` nem `SKOPIA_USER_PASSWORD` no `.env`. Executar o comando novamente com o mesmo e-mail redefine a senha e encerra todas as sessões abertas.
7. **Executar o [checklist pós-deploy](#23-checklist-pós-deploy)** e concluir os [passos operacionais pós-deploy das integrações](#24-passos-pós-deploy-consolidados-das-integrações).

### 2.2 Deploy de atualização (release nova)

1. **Inspecionar o estado atual e as novidades da release:**
   ```sh
   docker compose ps
   git rev-parse --short HEAD
   git fetch --tags origin
   git diff --stat HEAD..<ref-nova> -- drizzle/
   ```
   Revise a SPEC/PR da release para verificar:
   - se há migrações novas em `drizzle/` e se elas são retrocompatíveis (*expand*) ou destrutivas (veja a [Seção 5](#5-compatibilidade-de-migrações-do-banco));
   - se existem `Passos de produção` ou novas variáveis de ambiente.
2. **Preservar a imagem atual para rollback imediato:**
   ```sh
   ROLLBACK_TAG="skopia:rollback-$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD)"
   docker tag skopia:local "$ROLLBACK_TAG"
   echo "Imagem preservada em: $ROLLBACK_TAG"
   ```
3. **Executar o backup lógico pré-deploy e validar sua integridade** (procedimento completo na [Seção 4.1](#41-backup-lógico-e-verificação-imediata)):
   ```sh
   set -o pipefail
   BACKUP_DIR="/var/backups/skopia"
   install -d -m 700 "$BACKUP_DIR"
   BACKUP_FILE="$BACKUP_DIR/skopia-predeploy-$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD).dump"
   docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' > "$BACKUP_FILE"
   chmod 600 "$BACKUP_FILE"
   test -s "$BACKUP_FILE"
   sha256sum "$BACKUP_FILE" > "$BACKUP_FILE.sha256"
   docker compose exec -T db pg_restore --list < "$BACKUP_FILE" > /dev/null
   ```
   > **Regra de bloqueio obrigatória:** se qualquer um dos comandos acima falhar, se o arquivo tiver 0 bytes ou se `pg_restore --list` retornar erro, **aborte o deploy imediatamente** antes de trocar o commit ou executar `make up`.
4. **Atualizar o código e o `.env`:**
   ```sh
   git checkout <ref-nova>
   ```
   Caso a release introduza novas variáveis, atualize `.env` (mantendo `chmod 600 .env`) e registre os novos segredos no cofre externo antes de subir a aplicação.
5. **Construir e subir a nova release:**
   ```sh
   make up
   ```
   O `make up` reconstrói `skopia:local`, executa `migrate` automaticamente contra o banco e só sobe `app` após `migrate` terminar com código `0`, aguardando o healthcheck de `/api/health`.
6. **Taguear a imagem recém-publicada:**
   ```sh
   docker tag skopia:local "skopia:release-$(git rev-parse --short HEAD)"
   ```
7. **Executar o [checklist pós-deploy](#23-checklist-pós-deploy).** Se houver falha de saúde, autenticação ou funcionalidade crítica, acione imediatamente a [Seção 6](#6-procedimento-de-rollback-da-aplicação).

### 2.3 Checklist pós-deploy

- [ ] `curl -fsS http://127.0.0.1:3000/api/health` retorna HTTP `200` com `{"status":"ok","database":"ok"}`.
- [ ] `curl -fsS https://skopia.exemplo.com/api/health` (via proxy reverso HTTPS) retorna HTTP `200` com `{"status":"ok","database":"ok"}`.
- [ ] `docker compose ps` mostra `db` e `app` com status `Up ... (healthy)` e `migrate` encerrado com `Exited (0)`.
- [ ] `docker compose logs --tail=50 migrate app` não exibe erros críticos ou falhas de inicialização.
- [ ] Login real em `https://skopia.exemplo.com/login` funciona e redireciona para o carrossel.
- [ ] Painéis ativos (Agenda/Tarefas via kairo, Clima via Open-Meteo, Spotify e Windy) carregam conforme as integrações habilitadas.

### 2.4 Passos pós-deploy consolidados das integrações

Na primeira implantação (ou ao habilitar cada integração pela primeira vez):

- **kairo (SPEC-16):** gerar no kairo um token de API com escopo **"leitura e conclusão"** (com apenas "leitura", a listagem funciona e concluir tarefa falha com erro de permissão) e configurá-lo em `KAIRO_API_TOKEN` junto com `KAIRO_API_URL` sem `/api/v1`.
- **Preferências do usuário (SPEC-24, SPEC-25):** após o primeiro login, abrir **Configurações** na interface do skopia para definir manualmente o **local do clima** (usado por Open-Meteo e Windy) e o **modo noturno** (horário de ativação/desativação).
- **Spotify (SPEC-39):** cadastrar o app no Spotify Developer Dashboard em **Development Mode**, registrar exatamente o `SPOTIFY_REDIRECT_URI` em HTTPS (ex.: `https://skopia.exemplo.com/api/spotify/auth/callback`), incluir a conta do usuário na allowlist do app (conta **Spotify Premium** necessária para controle de reprodução) e concluir a conexão OAuth pela tela de Configurações.
- **Windy (SPEC-41):** conferir o enquadramento do uso pessoal nos Termos de Uso do Windy; manter `WINDY_EMBED_URL` vazia em produção para usar o embed oficial (`https://embed.windy.com/embed.html`).

---

## 3. Inventário, preservação e rotação de segredos

### 3.1 Inventário completo de variáveis de ambiente

A tabela abaixo cobre 100% das variáveis lidas por `compose.yaml`, `next.config.ts`, `src/` e `scripts/`:

| Variável | Classificação | Obrigatória em produção? | Geração / Formato | Impacto de perda ou rotação e procedimento |
|---|---|---|---|---|
| `POSTGRES_USER`, `POSTGRES_DB` | Configuração | Sim (padrão `skopia`) | Identificador alfanumérico simples | Alterar após a criação inicial do volume `skopia-pgdata` **não** altera o banco nem o usuário existentes (o entrypoint da imagem oficial ignora essas variáveis quando o volume já está inicializado). |
| `POSTGRES_PORT` | Configuração | Não (padrão `5432`) | Porta TCP local (`127.0.0.1`) | Altera apenas o binding local no host; dentro da rede Compose, `app` e `migrate` continuam acessando `db:5432`. |
| `POSTGRES_PASSWORD` | Segredo crítico | Sim | `openssl rand -hex 24` (use apenas caracteres alfanuméricos/hex; evite `@`, `:`, `/`, `?`, `#`, `%` porque o `compose.yaml` interpola direto em `DATABASE_URL` sem URL-encoding) | Em volume já existente, trocar no `.env` sem alterar a senha no Postgres quebra `migrate` e `app`. **Rotação:** 1) `docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "ALTER USER \"'"$POSTGRES_USER"'\" WITH PASSWORD '\''<nova-senha>'\'';"'` (ou via `psql` interativo sem gravar no histórico); 2) atualizar `POSTGRES_PASSWORD` (e `DATABASE_URL`) no `.env`; 3) reiniciar `app` com `docker compose up -d --no-build --wait app`. |
| `DATABASE_URL` | Segredo derivado | Montada automaticamente no `compose.yaml`; necessária para comandos locais (`make db-migrate`, `drizzle-kit`) | `postgres://<user>:<pass>@127.0.0.1:5432/<db>` (host) / `postgres://<user>:<pass>@db:5432/<db>` (Compose) | Mantida sincronizada com `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`. Nunca commitar. |
| `BETTER_AUTH_SECRET` | Segredo crítico | Sim | `openssl rand -base64 32` (chave exclusiva; **nunca** reutilizar em `SPOTIFY_TOKEN_ENCRYPTION_KEY`) | Perda ou rotação (após reiniciar `app`) invalida imediatamente todas as sessões ativas em `session`. A senha do usuário em `account` **não** é perdida — basta fazer login novamente. **Rotação:** gerar nova chave, atualizar `.env`, rodar `docker compose up -d --no-build --wait app` e logar de novo. |
| `BETTER_AUTH_URL` | Configuração crítica | Sim | Origem HTTPS pública sem barra final (ex.: `https://skopia.exemplo.com`) | Controla cookies `Secure` do Better Auth e a validação de origem confiável/CSRF do Spotify (`getTrustedAppOrigin()` em `src/lib/spotify/origin.ts`). Origem divergente quebra login e o fluxo OAuth/mutações do Spotify. |
| `AUTH_IP_HEADER` | Configuração de segurança | Recomendada atrás de proxy reverso | Nome do cabeçalho sobrescrito pelo proxy (ex.: `x-real-ip`) | Sem ela, o rate limit do login (5 tentativas / 60 s em `/sign-in/email`) pode contar pelo IP do proxy. Se configurada sem que o proxy sobrescreva o cabeçalho, clientes podem forjar o IP. |
| `KAIRO_API_URL` | Configuração | Para Agenda/Tarefas (F1, F3, F4) | URL base do kairo sem `/api/v1` (ex.: `https://kairo.exemplo.com`) | Se vazia, o app sobe normalmente e as chamadas ao kairo retornam `not_configured`. |
| `KAIRO_API_TOKEN` | Segredo crítico | Para Agenda/Tarefas (F1, F3, F4) | Token gerado no kairo com escopo `"leitura e conclusão"` | **Rotação:** gerar novo token no kairo, atualizar `.env`, reiniciar `app` (`docker compose up -d --no-build --wait app`), validar leitura e conclusão de tarefa no painel e revogar o token antigo no kairo. |
| `OPEN_METEO_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://api.open-meteo.com` | Sem segredo; usada apenas em E2E ou proxy local. |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Configuração / Segredo crítico | Para Spotify (F8) | Credenciais do app no Spotify Developer Dashboard | Vazias: o app sobe e o painel informa que o Spotify não está configurado. **Rotação do secret:** regenerar `Client Secret` no Spotify Developer Dashboard, atualizar `.env` e reiniciar `app`. |
| `SPOTIFY_REDIRECT_URI` | Configuração crítica | Para Spotify (F8) | `https://skopia.exemplo.com/api/spotify/auth/callback` (HTTPS obrigatório em produção; `localhost` rejeitado) | Deve coincidir exatamente com o Redirect URI cadastrado no Spotify Developer Dashboard e com a origem de `BETTER_AUTH_URL`. |
| `SPOTIFY_TOKEN_ENCRYPTION_KEY` | Segredo crítico | Para Spotify (F8) | `openssl rand -base64 32` (32 bytes em base64/base64url ou 64 caracteres hex; **separada** de `BETTER_AUTH_SECRET`, conforme ADR 0002) | Cifra `access_token_enc` e `refresh_token_enc` na tabela `spotify_connections` via AES-256-GCM (`src/lib/spotify/crypto.ts`). **Caso de borda:** se perdida ou trocada sem preservar a anterior, o banco restaura normalmente e o app segue saudável, mas `decryptToken` lança `SpotifyCryptoError` (`"Falha ao decifrar token"`); basta desconectar/reconectar o Spotify via OAuth em Configurações. |
| `SPOTIFY_ACCOUNTS_URL`, `SPOTIFY_API_URL` | Configuração | Não (deixar vazias em produção) | Em `NODE_ENV=production`, qualquer valor diferente de `https://accounts.spotify.com` e `https://api.spotify.com` desabilita a integração (`src/lib/spotify/config.ts`) | Manter vazias em produção. |
| `WINDY_EMBED_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://embed.windy.com/embed.html` e configura a diretiva CSP `frame-src` em `next.config.ts` | Em produção, qualquer origem diferente da oficial lança `WindyConfigError` (`src/lib/windy/config.ts`). Não precisa ser declarada no `compose.yaml` nem no `.env` de produção. |
| `SKOPIA_USER_EMAIL`, `SKOPIA_USER_PASSWORD` | Credencial efêmera | Apenas ao rodar `tools/create-user.mjs` | E-mail do dono + senha (12 a 128 caracteres) lida com `read -s` | **Nunca** gravar no `.env` nem no histórico do shell. Reexecutar `tools/create-user.mjs` com o mesmo e-mail redefine a senha e invalida todas as sessões abertas. |
| `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL` | **Proibidas em produção** | **Nunca definir** | Exclusivas de testes automatizados | Enfraquecem validações de origem do Spotify/Windy ou ativam hooks de teste (`src/app/page.tsx`, `src/lib/spotify/config.ts`, `src/lib/windy/config.ts`). |

> Variáveis internas já controladas pelo `Dockerfile` ou scripts (`NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, `HOSTNAME=0.0.0.0`, `PORT=3000`, `MIGRATIONS_FOLDER=./drizzle`) não precisam ser alteradas em produção.

### 3.2 Preservação e recuperação de segredos

- **Regra de ouro:** o backup do PostgreSQL **não** contém os segredos do `.env` (guarda apenas o hash da senha do usuário único, sessões e os tokens do Spotify já cifrados com `SPOTIFY_TOKEN_ENCRYPTION_KEY`). Sem os segredos preservados fora do servidor, uma restauração em host novo não reativa kairo nem Spotify automaticamente.
- **Cofre externo:** mantenha uma cópia cifrada de todos os segredos críticos (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `KAIRO_API_TOKEN`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_TOKEN_ENCRYPTION_KEY` e a senha do usuário único) e dos parâmetros críticos (`BETTER_AUTH_URL`, `SPOTIFY_REDIRECT_URI`, `KAIRO_API_URL`, `AUTH_IP_HEADER`) num gerenciador de senhas / cofre pessoal fora do servidor de produção e fora do Git.
- **Proteção no host:** o arquivo `.env` deve pertencer apenas ao usuário operacional, com permissão `chmod 600 .env`, nunca versionado no Git e nunca copiado em claro para diretórios compartilhados ou públicos.
- **Isolamento da fábrica:** hosts reais e literais de produção ficam registrados em `.fabrica/producao.txt` e permanecem fora do alcance das etapas automatizadas de agente; toda operação em produção é executada manualmente pelo operador humano.

---

## 4. Backup e restauração verificáveis do PostgreSQL

Todos os comandos abaixo operam sobre o serviço `db` (`postgres:19-alpine`) definido em `compose.yaml` e devem ser executados na raiz do diretório do projeto com `export NODE_VERSION="$(cat .nvmrc)"` ativo no shell.

### 4.1 Backup lógico e verificação imediata

1. Preparar o diretório local de backups com acesso restrito ao operador:
   ```sh
   BACKUP_DIR="/var/backups/skopia"
   install -d -m 700 "$BACKUP_DIR"
   BACKUP_FILE="$BACKUP_DIR/skopia-$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```
2. Gerar o dump lógico em formato customizado comprimido (`-Fc`), sem amarrar dono ou privilégios específicos (`--no-owner --no-privileges`):
   ```sh
   set -o pipefail
   docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' \
     > "$BACKUP_FILE"
   chmod 600 "$BACKUP_FILE"
   ```
3. **Verificação imediata obrigatória** (sem passar nestes 3 passos, o backup é considerado inválido e qualquer deploy pendente deve ser abortado):
   ```sh
   # 1. Conferir que o arquivo existe e não está vazio
   test -s "$BACKUP_FILE"

   # 2. Gerar checksum SHA-256
   sha256sum "$BACKUP_FILE" > "$BACKUP_FILE.sha256"

   # 3. Validar a leitura do índice/TOC do arquivo customizado
   docker compose exec -T db pg_restore --list < "$BACKUP_FILE" > /dev/null
   ```

### 4.2 Cópia externa cifrada e retenção

- Copie tanto `$BACKUP_FILE` quanto `$BACKUP_FILE.sha256` para um destino externo fora do servidor de produção, com transporte e armazenamento cifrados (o dump contém e-mail/hash da senha do usuário, sessões ativas, preferências e tokens do Spotify cifrados).
- **Retenção mínima sugerida:** manter os últimos **7 backups diários**, **4 semanais** e o **snapshot pré-deploy** de cada atualização até a release nova se provar estável.

### 4.3 Teste periódico de restauração (sem afetar o banco ativo)

Execute periodicamente (e sempre que quiser auditar um backup antes de confiar nele) restaurando o `.dump` num banco temporário isolado (`skopia_restore_check`) dentro do mesmo container `db`:

```sh
# 1. Validar integridade do arquivo pelo checksum
sha256sum -c "$BACKUP_FILE.sha256"

# 2. Criar um banco temporário limpo
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS skopia_restore_check;" \
  -c "CREATE DATABASE skopia_restore_check;"'

# 3. Restaurar o dump no banco temporário com falha imediata em caso de erro
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d skopia_restore_check \
  --no-owner --no-privileges --exit-on-error' < "$BACKUP_FILE"

# 4. Conferir presença das tabelas principais e contagens
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d skopia_restore_check -v ON_ERROR_STOP=1 -c "
  SELECT '\''user'\'' AS tabela, count(*) FROM \"user\"
  UNION ALL SELECT '\''user_preferences'\'', count(*) FROM user_preferences
  UNION ALL SELECT '\''productivity_timers'\'', count(*) FROM productivity_timers
  UNION ALL SELECT '\''spotify_connections'\'', count(*) FROM spotify_connections
  UNION ALL SELECT '\''drizzle.__drizzle_migrations'\'', count(*) FROM drizzle.__drizzle_migrations;
"'

# 5. Remover o banco temporário após a verificação
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS skopia_restore_check;"'
```

### 4.4 Restauração completa no banco ativo

Use este procedimento em recuperação de desastre ou no [Cenário 2 de rollback](#cenário-2--rollback-coordenado-aplicação--banco):

1. **Validar o arquivo escolhido antes de parar ou apagar qualquer dado:**
   ```sh
   sha256sum -c "$BACKUP_FILE.sha256"
   docker compose exec -T db pg_restore --list < "$BACKUP_FILE" > /dev/null
   ```
2. **Parar o container `app`** para encerrar escritas e conexões abertas da aplicação:
   ```sh
   docker compose stop app
   ```
3. **Tirar um backup de segurança pré-restauração** (se o banco atual ainda responder), permitindo voltar atrás caso o arquivo escolhido esteja errado:
   ```sh
   set -o pipefail
   PRE_RESTORE_FILE="$BACKUP_DIR/skopia-pre-restore-$(date -u +%Y%m%dT%H%M%SZ).dump"
   docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' \
     > "$PRE_RESTORE_FILE"
   chmod 600 "$PRE_RESTORE_FILE"
   ```
4. **Limpar integralmente os schemas `public` e `drizzle`** do banco alvo (evita sobras de tabelas, colunas ou registros de `drizzle.__drizzle_migrations` criados depois do backup):
   ```sh
   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 \
     -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;"'
   ```
5. **Restaurar o dump validado** com falha imediata em caso de erro:
   ```sh
   docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
     --no-owner --no-privileges --exit-on-error' < "$BACKUP_FILE"
   ```
6. **Conferir tabelas e histórico de migrações:**
   ```sh
   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 \
     -c "\dt public.*" \
     -c "SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id;"'
   ```
7. **Subir novamente a aplicação sem rebuild** e aguardar o healthcheck:
   ```sh
   docker compose up -d --no-build --wait app
   ```
8. **Executar o checklist pós-restauração:**
   - [ ] `curl -fsS http://127.0.0.1:3000/api/health` retorna HTTP `200` com `{"status":"ok","database":"ok"}`.
   - [ ] Login funciona com o usuário único restaurado; preferências (`user_preferences`) e timers (`productivity_timers`) estão íntegros.
   - [ ] Se a `SPOTIFY_TOKEN_ENCRYPTION_KEY` do `.env` for a mesma da época do backup, a conexão Spotify continua operacional; se a chave mudou, desconecte e reconecte o Spotify pelo OAuth em Configurações.

### 4.5 Recuperação em host novo (volume `skopia-pgdata` ausente)

1. Clonar o repositório no commit/tag desejado e restaurar o `.env` completo a partir do cofre externo (`chmod 600 .env`).
2. Subir apenas o serviço `db` para inicializar o volume limpo:
   ```sh
   make db-up
   ```
3. Executar os passos 1, 4, 5 e 6 da [Seção 4.4](#44-restauração-completa-no-banco-ativo) para validar e restaurar o `.dump` trazido do armazenamento externo.
4. Subir a pilha completa com `make up`: o serviço `migrate` consulta `drizzle.__drizzle_migrations` e aplica apenas eventuais migrações mais novas que o backup, sem reaplicar o que já existe.
5. Executar o [checklist pós-restauração](#44-restauração-completa-no-banco-ativo).

---

## 5. Compatibilidade de migrações do banco

### Mecânica *forward-only* do Drizzle

O skopia aplica migrações automaticamente antes de o `app` subir por meio do serviço `migrate`, que executa `node tools/migrate.mjs` (empacotado a partir de `scripts/migrate.ts`) usando `drizzle-orm/postgres-js/migrator` sobre a pasta `drizzle/`:

- O migrador é **estritamente *forward-only*** — não existem *down migrations* automáticas.
- O histórico de migrações aplicadas fica gravado em `drizzle.__drizzle_migrations` (`hash`, `created_at`).
- Cada entrada de `drizzle/meta/_journal.json` possui um timestamp `when`. Ao executar, o migrador aplica apenas entradas cujo `when` seja **estritamente maior** que o último `created_at` gravado no banco.

### Consequência direta para rollback

Se a versão anterior da aplicação (com `drizzle/` contendo apenas migrações mais antigas) for iniciada contra um banco que já tem uma migração mais nova aplicada:

- O serviço `migrate` conclui com **código `0` (no-op)** — ele não falha nem desfaz a migração nova.
- Portanto, um **rollback só de aplicação** (sem restaurar o banco) só funciona se o código da release anterior continuar compatível com o schema deixado pela release nova.

### Padrão obrigatório: *Expand and Contract*

Seguindo os ADRs 0002 e 0005 (`user_preferences`, colunas opcionais e ausência de `pgEnum`), toda mudança de schema deve seguir o padrão **Expand and Contract**:

| Categoria | Exemplos | Compatível com rollback só de aplicação? | Cenário de rollback aplicável |
|---|---|---|---|
| **Retrocompatível (*Expand*, padrão)** | Criar tabela nova; adicionar coluna **nulável** ou com `DEFAULT` seguro; criar índice que não quebre consultas/escritas anteriores. | **Sim** — o código anterior ignora tabelas/colunas novas e continua operando normalmente. | **Cenário 1** (só aplicação, sem restaurar banco). |
| **Incompatível / destrutiva (*Contract* imediato)** | `DROP TABLE`, `DROP COLUMN`, `RENAME TABLE/COLUMN`, alteração incompatível de tipo de coluna, adição de `NOT NULL`, `UNIQUE` ou `CHECK` que o código anterior não preenche ou não respeita. | **Não** — o código anterior pode falhar em leituras ou gravações contra o schema alterado. | **Cenário 2** (coordenado com restauração limpa do backup pré-deploy). |

**Regra para mudanças destrutivas:** sempre que possível, divida a mudança em duas releases:
1. **Release 1 (*Expand*):** o código para de depender da coluna/tabela antiga (ou passa a gravar nos dois formatos), mantendo o schema retrocompatível.
2. **Release 2 (*Contract*):** somente depois que a Release 1 estiver estável em produção, remova a coluna ou tabela antiga numa migração posterior.

Quando uma migração incompatível não puder ser evitada, registre explicitamente na SPEC e no PR da release que o rollback exige o **Cenário 2 (restauração do backup pré-deploy)**.

### Regra de imutabilidade

- **Nunca** edite nem apague arquivos `.sql` já aplicados em `drizzle/`, nem altere retroativamente `drizzle/meta/_journal.json`.
- Toda correção de schema entra sempre como uma **nova migração** gerada por `make db-generate`.

---

## 6. Procedimento de rollback da aplicação

### Árvore de decisão

```text
A release nova aplicou migração incompatível/destrutiva
ou corrompeu dados no banco?
├── NÃO → A imagem skopia:rollback-<tag> ainda existe localmente (`docker images skopia`)?
│         ├── SIM → Cenário 1: Rollback só de aplicação (retaguear imagem)
│         └── NÃO → Cenário 3: Fallback por rebuild via Git (sem restaurar banco)
└── SIM → A imagem skopia:rollback-<tag> ainda existe localmente (`docker images skopia`)?
          ├── SIM → Cenário 2: Rollback coordenado (restaurar backup pré-deploy + retaguear imagem)
          └── NÃO → Cenário 3: Fallback por rebuild via Git (com restauração do backup pré-deploy)
```

### Cenário 1 — Rollback só de aplicação

Use quando a release nova não tem migração ou tem apenas migrações retrocompatíveis (*expand*) e os dados no banco estão íntegros.

1. Listar as tags preservadas e escolher a tag criada antes do deploy:
   ```sh
   docker images skopia
   ```
2. Retaguear a imagem preservada para `skopia:local`:
   ```sh
   docker tag skopia:rollback-<timestamp>-<sha> skopia:local
   ```
3. Se alguma variável do `.env` tiver sido alterada de forma incompatível para a release nova, restaurar o valor anterior no `.env`.
4. Subir a aplicação sem rebuild, aguardando o healthcheck:
   ```sh
   export NODE_VERSION="$(cat .nvmrc)"
   docker compose up -d --no-build --wait app
   ```
   O serviço `migrate` executa novamente e conclui em no-op (código `0`) se o banco estiver igual ou à frente; em seguida o `app` sobe com a imagem anterior.
5. Executar o [checklist pós-rollback](#checklist-pós-rollback-obrigatório).

### Cenário 2 — Rollback coordenado (aplicação + banco)

Use quando a release nova aplicou uma migração incompatível/destrutiva ou causou corrupção lógica de dados.

1. Parar o container `app`:
   ```sh
   docker compose stop app
   ```
2. Restaurar o backup pré-deploy usando os passos 1 e 3–6 da [Seção 4.4](#44-restauração-completa-no-banco-ativo) (validação do dump, backup pré-restauração se aplicável, limpeza integral dos schemas `public` e `drizzle`, `pg_restore --no-owner --no-privileges --exit-on-error` e conferência das tabelas).
3. Retaguear a imagem anterior para `skopia:local` e reverter eventuais mudanças no `.env`:
   ```sh
   docker tag skopia:rollback-<timestamp>-<sha> skopia:local
   ```
4. Subir a aplicação sem rebuild, aguardando o healthcheck:
   ```sh
   export NODE_VERSION="$(cat .nvmrc)"
   docker compose up -d --no-build --wait app
   ```
   O serviço `migrate` valida que `drizzle.__drizzle_migrations` está alinhado ao `drizzle/` da imagem anterior e encerra com código `0`; o `app` sobe saudável.
5. Executar o [checklist pós-rollback](#checklist-pós-rollback-obrigatório) e **registrar o RPO**: todos os dados gravados no banco entre o horário do backup pré-deploy e o rollback foram descartados.

### Cenário 3 — Fallback por rebuild via Git

Use quando a tag `skopia:rollback-<timestamp>-<sha>` não estiver mais disponível no cache local do Docker (por exemplo, após `docker image prune`).

1. Se houver incompatibilidade de schema ou corrupção de dados, parar `app` e restaurar o backup pré-deploy seguindo os passos 1 e 2 do [Cenário 2](#cenário-2--rollback-coordenado-aplicação--banco).
2. Voltar o repositório ao commit ou tag anterior e restaurar o `.env` se necessário:
   ```sh
   git checkout <commit-ou-tag-anterior>
   ```
3. Reconstruir a imagem e subir a pilha aguardando o healthcheck:
   ```sh
   make up
   ```
4. Executar o [checklist pós-rollback](#checklist-pós-rollback-obrigatório).

### Checklist pós-rollback obrigatório

- [ ] **Imagem ativa confirmada:** o Image ID do container `app` coincide com o da tag preservada (ou do rebuild):
  ```sh
  docker inspect --format '{{.Image}}' "$(docker compose ps -q app)"
  docker image inspect --format '{{.Id}}' skopia:local
  ```
- [ ] **Saúde local e externa:** `curl -fsS http://127.0.0.1:3000/api/health` e `curl -fsS https://skopia.exemplo.com/api/health` retornam HTTP `200` com `{"status":"ok","database":"ok"}`.
- [ ] **Containers e logs limpos:** `docker compose ps` mostra `db` e `app` saudáveis e `migrate` com `Exited (0)`; `docker compose logs --tail=50 migrate app` não mostra erros críticos.
- [ ] **Validação funcional:** login funciona e o carrossel/preferências carregam normalmente.
