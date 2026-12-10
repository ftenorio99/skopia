# Runbook operacional do skopia

Guia operacional para implantar, manter, fazer backup, restaurar e reverter o **skopia** em produção sobre a pilha Docker Compose dedicada (`deploy/prod/compose.yaml`), com imagem `linux/arm64` pré-construída fora do servidor e publicada atrás do Nginx Proxy Manager na rede Docker `npm_default`. Todos os domínios, hosts, e-mails e caminhos de backup abaixo são fictícios (ex.: `https://skopia.exemplo.com`, `https://kairo.exemplo.com`, `<host-producao>`, `voce@exemplo.com`); substitua pelos valores reais apenas no servidor de produção e nunca versionados no Git.

## Sumário

1. [Topologia e pré-requisitos de produção](#1-topologia-e-pré-requisitos-de-produção)
2. [Deploy manual](#2-deploy-manual)
3. [Inventário, preservação e rotação de segredos](#3-inventário-preservação-e-rotação-de-segredos)
4. [Backup e restauração verificáveis do PostgreSQL](#4-backup-e-restauração-verificáveis-do-postgresql)
5. [Compatibilidade de migrações do banco](#5-compatibilidade-de-migrações-do-banco)
6. [Procedimento de rollback da aplicação](#6-procedimento-de-rollback-da-aplicação)

---

## 1. Topologia e pré-requisitos de produção

### Pilha versionada de produção

A produção utiliza a pilha dedicada **`deploy/prod/compose.yaml`** (projeto `skopia-prod`) e o modelo **`deploy/prod/.env.example`**. O arquivo `compose.yaml` da raiz permanece exclusivo para desenvolvimento local e testes automatizados (`make db-up`, `make test`, `make e2e`).

A imagem da aplicação (`skopia-prod:<sha-curto>`) é construída **fora do servidor** para `linux/arm64` usando `make prod-image` (`Dockerfile` com `FROM --platform=$BUILDPLATFORM` no estágio de build, dispensando emulação QEMU) e carregada no servidor via `docker load`. Nenhum serviço publica portas no host.

| Serviço | Imagem / comando | Rede, recursos e persistência | Papel operacional |
|---|---|---|---|
| `db` (`skopia-prod-db`) | `postgres:19-alpine` | Apenas rede `internal` (sem `ports`); volume persistente nomeado `skopia-prod-pgdata` montado em `/var/lib/postgresql` (sem scripts de init de testes); `restart: unless-stopped`; `mem_limit: 256m`; `logging` `json-file` (`10m` × 3) | Banco relacional principal. Healthcheck via `pg_isready -h 127.0.0.1`. Inacessível pelo proxy reverso e por outros containers fora da rede `internal`. |
| `migrate` | `skopia-prod:${SKOPIA_TAG}` (`profiles: [tools]`), executando `node tools/migrate.mjs` | Apenas rede `internal`; `mem_limit: 256m`; `logging` `json-file` (`10m` × 3) | Empacota `scripts/migrate.ts` (via `esbuild` no `Dockerfile`). Não sobe com `docker compose up`: é executado explicitamente antes da troca de `app`, mantendo a versão anterior no ar se alguma migração falhar. |
| `app` (`skopia-prod-app`) | `skopia-prod:${SKOPIA_TAG}`, executando `node server.js` (`.next/standalone`) como usuário `node` | Redes `npm_default` (externa) e `internal` (sem `ports`); `restart: unless-stopped`; `mem_limit: 384m`; `logging` `json-file` (`10m` × 3) | Aplicação Next.js. Sobe após `db` saudável (`depends_on`). Possui `HEALTHCHECK` nativo consultando `GET http://127.0.0.1:3000/api/health` dentro do container (espera HTTP `200` com `{"status":"ok","database":"ok"}`). |

### Requisitos do proxy reverso HTTPS (Nginx Proxy Manager)

Configure um Proxy Host dedicado no **Nginx Proxy Manager** (conectado à rede Docker externa `npm_default`) apontando para **`http://skopia-prod-app:3000`**, atendendo o domínio público do skopia (ex.: `https://skopia.exemplo.com`):

1. **Encaminhamento de cabeçalhos de origem:** envie `Host`, `X-Forwarded-Proto: https` e `X-Forwarded-Host` coerentes com `BETTER_AUTH_URL`.
2. **Sobrescrita do cabeçalho de IP do cliente:** o `deploy/prod/compose.yaml` fixa `AUTH_IP_HEADER: x-real-ip`. Garanta que o Nginx Proxy Manager **sobrescreva** (nunca anexe nem repasse sem validação) o cabeçalho `X-Real-IP` com `$remote_addr` (endereço IP real da conexão TCP do cliente). O limite de tentativas de login em `src/lib/auth/index.ts` (5 tentativas a cada 60 s em memória em `/sign-in/email`) depende desse cabeçalho; confiar num valor enviado pelo navegador permite falsificação de IP.
3. **Rotas sem cache agressivo:** mantenha acessíveis e sem cache agressivo no proxy:
   - `/api/auth/*` (autenticação Better Auth)
   - `/api/health` (healthcheck e monitoramento)
   - Ativos públicos da PWA liberados no matcher de `src/proxy.ts`: `/manifest.webmanifest`, `/favicon.ico` e `/icons/*` (`icon-192.png`, `/icons/icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `icon.svg`).

### Pré-requisitos

- **Na máquina local (onde a imagem é construída):** Docker Engine com `docker buildx`, `make`, `git`, `gzip` e `ssh`.
- **No servidor de produção (`linux/arm64`):** Docker Engine e Docker Compose v2+ (`docker compose version`), rede externa `npm_default` ativa (Nginx Proxy Manager), `openssl`, `curl`, `sha256sum` e `gunzip`. Não é necessário instalar Node, pnpm nem clonar o código-fonte no servidor.
- **Fora do servidor:** cofre pessoal / gerenciador de senhas para guarda dos segredos e armazenamento externo cifrado para cópia dos backups.

> Todos os comandos `docker compose ...` das seções abaixo assumem execução no diretório de produção no servidor (ex.: `/opt/skopia-prod`), onde residem `compose.yaml` (cópia de `deploy/prod/compose.yaml`) e `.env`.

---

## 2. Deploy manual

Não há deploy automático por push na `main`. Toda implantação ou atualização é executada manualmente a partir de um commit ou tag aprovado da `main`.

### 2.1 Primeiro deploy (ambiente limpo)

1. **Na máquina local, construir a imagem `linux/arm64` a partir do commit/tag aprovado da `main`:**
   ```sh
   git checkout <commit-ou-tag-aprovado>
   TAG="$(git rev-parse --short HEAD)"
   make prod-image
   docker image inspect --format '{{.Os}}/{{.Architecture}}' "skopia-prod:${TAG}"
   ```
   A inspeção deve retornar `linux/arm64`.
2. **Transferir a imagem para o servidor de produção (sem build no host):**
   ```sh
   docker save "skopia-prod:${TAG}" | gzip | ssh <host-producao> 'gunzip | docker load'
   ```
3. **Preparar o diretório de produção no servidor** (ex.: `/opt/skopia-prod`) com `deploy/prod/compose.yaml` (como `compose.yaml`) e o arquivo `.env` restrito a partir de `deploy/prod/.env.example`:
   ```sh
   install -d -m 700 /opt/skopia-prod
   ```
   Copie `deploy/prod/compose.yaml` para `/opt/skopia-prod/compose.yaml` e `deploy/prod/.env.example` para `/opt/skopia-prod/.env`, aplicando permissão restrita:
   ```sh
   chmod 600 /opt/skopia-prod/.env
   ```
   Preencha todas as variáveis obrigatórias, os segredos de produção (veja a [Seção 3](#3-inventário-preservação-e-rotação-de-segredos)) e defina `SKOPIA_TAG=<tag>` com o SHA curto transferido no passo 2.
4. **Conferir ausência de variáveis de teste/E2E:** verifique no `.env` e no ambiente do shell que **nenhuma** variável exclusiva de teste está definida (`SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL`).
5. **Subir o banco, aplicar as migrações e subir a aplicação** no diretório `/opt/skopia-prod`:
   ```sh
   cd /opt/skopia-prod
   docker compose up -d --wait db
   docker compose run -T --rm migrate
   docker compose up -d --wait app
   ```
   O serviço `app` só é considerado pronto após o `HEALTHCHECK` interno de `/api/health` responder HTTP `200` com `{"status":"ok","database":"ok"}`.
6. **Configurar o Proxy Host no Nginx Proxy Manager** apontando para `http://skopia-prod-app:3000` (na rede `npm_default`), conforme a [Seção 1](#requisitos-do-proxy-reverso-https-nginx-proxy-manager).
7. **Criar o usuário único** sem gravar a senha no histórico do shell (senha entre 12 e 128 caracteres):
   ```sh
   cd /opt/skopia-prod
   read -s SKOPIA_USER_PASSWORD && echo
   export SKOPIA_USER_PASSWORD
   SKOPIA_USER_EMAIL="voce@exemplo.com" \
     docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs
   unset SKOPIA_USER_PASSWORD
   ```
   > Nunca grave `SKOPIA_USER_EMAIL` nem `SKOPIA_USER_PASSWORD` no `.env`. Executar o comando novamente com o mesmo e-mail redefine a senha e encerra todas as sessões abertas.
8. **Executar o [checklist pós-deploy](#23-checklist-pós-deploy)** e concluir os [passos operacionais pós-deploy das integrações](#24-passos-pós-deploy-consolidados-das-integrações).

### 2.2 Deploy de atualização (release nova)

1. **Inspecionar o estado atual e as novidades da release:**
   - No servidor (`/opt/skopia-prod`):
     ```sh
     cd /opt/skopia-prod
     docker compose ps
     grep '^SKOPIA_TAG=' .env
     ```
   - Na máquina local:
     ```sh
     git fetch --tags origin
     git diff --stat <tag-atual>..<ref-nova> -- drizzle/ deploy/prod/
     ```
   Revise a SPEC/PR da release para verificar:
   - se há migrações novas em `drizzle/` e se elas são retrocompatíveis (*expand*) ou destrutivas (veja a [Seção 5](#5-compatibilidade-de-migrações-do-banco));
   - se `deploy/prod/compose.yaml` mudou ou se existem novas variáveis de ambiente.
2. **Anotar a tag atual para rollback imediato** (a imagem `skopia-prod:<tag-atual>` permanece no Docker do servidor até a limpeza manual pós-estabilização):
   ```sh
   ROLLBACK_TAG="$(grep '^SKOPIA_TAG=' /opt/skopia-prod/.env | cut -d= -f2)"
   echo "Tag atual preservada para rollback: skopia-prod:${ROLLBACK_TAG}"
   ```
3. **Executar o backup lógico pré-deploy e validar sua integridade** (procedimento completo na [Seção 4.1](#41-backup-lógico-e-verificação-imediata)):
   ```sh
   set -o pipefail
   cd /opt/skopia-prod
   BACKUP_DIR="/var/backups/skopia"
   install -d -m 700 "$BACKUP_DIR"
   BACKUP_FILE="$BACKUP_DIR/skopia-predeploy-$(date -u +%Y%m%dT%H%M%SZ)-${ROLLBACK_TAG}.dump"
   docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' > "$BACKUP_FILE"
   chmod 600 "$BACKUP_FILE"
   test -s "$BACKUP_FILE"
   sha256sum "$BACKUP_FILE" > "$BACKUP_FILE.sha256"
   docker compose exec -T db pg_restore --list < "$BACKUP_FILE" > /dev/null
   ```
   > **Regra de bloqueio obrigatória:** se qualquer um dos comandos acima falhar, se o arquivo tiver 0 bytes ou se `pg_restore --list` retornar erro, **aborte o deploy imediatamente** antes de migrar ou trocar a imagem.
4. **Na máquina local, construir e transferir a nova imagem `linux/arm64`:**
   ```sh
   git checkout <ref-nova>
   NEW_TAG="$(git rev-parse --short HEAD)"
   make prod-image
   docker save "skopia-prod:${NEW_TAG}" | gzip | ssh <host-producao> 'gunzip | docker load'
   ```
   Se `deploy/prod/compose.yaml` tiver mudado na release, copie a versão nova para `/opt/skopia-prod/compose.yaml`. Se houver novas variáveis, atualize `/opt/skopia-prod/.env` (mantendo `chmod 600 .env`) e registre novos segredos no cofre externo.
5. **Executar as migrações com a imagem nova antes de trocar o `app`:**
   ```sh
   cd /opt/skopia-prod
   SKOPIA_TAG="<new-tag>" docker compose run -T --rm migrate
   ```
   Se a migração falhar, o `skopia-prod-app` anterior continua no ar sem alteração.
6. **Atualizar `SKOPIA_TAG` no `.env` e trocar o container `app` aguardando o healthcheck:**
   ```sh
   sed -i "s/^SKOPIA_TAG=.*/SKOPIA_TAG=<new-tag>/" .env
   docker compose up -d --wait --wait-timeout 60 app
   ```
7. **Executar o [checklist pós-deploy](#23-checklist-pós-deploy).** Se houver falha de saúde, autenticação ou funcionalidade crítica, acione imediatamente a [Seção 6](#6-procedimento-de-rollback-da-aplicação). Após a estabilização da release, mantenha pelo menos as 2 tags mais recentes de `skopia-prod` no servidor para rollback rápido.

### 2.3 Checklist pós-deploy

- [ ] `docker compose ps` (em `/opt/skopia-prod`) mostra `skopia-prod-db` e `skopia-prod-app` com status `Up ... (healthy)` e **nenhuma porta publicada no host**.
- [ ] `curl -fsS https://skopia.exemplo.com/api/health` (via Nginx Proxy Manager na `npm_default`) retorna HTTP `200` com `{"status":"ok","database":"ok"}`.
- [ ] `docker compose logs --tail=50 app` não exibe erros críticos ou falhas de inicialização.
- [ ] Login real em `https://skopia.exemplo.com/login` funciona e redireciona para o carrossel.
- [ ] Painéis ativos (Agenda/Tarefas via kairo, Clima via Open-Meteo, Spotify e Windy) carregam conforme as integrações habilitadas.

### 2.4 Passos pós-deploy consolidados das integrações

Na primeira implantação (ou ao habilitar cada integração pela primeira vez):

- **kairo (SPEC-16):** gerar no kairo um token de API com escopo **"leitura e conclusão"** (com apenas "leitura", a listagem funciona e concluir tarefa falha com erro de permissão) e configurá-lo em `KAIRO_API_TOKEN` junto com `KAIRO_API_URL` sem `/api/v1`.
- **Preferências do usuário (SPEC-24, SPEC-25):** após o primeiro login, abrir **Configurações** na interface do skopia para definir manualmente o **local do clima** (usado por Open-Meteo e Windy) e o **modo noturno** (horário de ativação/desativação).
- **Spotify (SPEC-39):** cadastrar o app no Spotify Developer Dashboard em **Development Mode**, registrar exatamente o `SPOTIFY_REDIRECT_URI` em HTTPS (ex.: `https://skopia.exemplo.com/api/spotify/auth/callback`), incluir a conta do usuário na allowlist do app (conta **Spotify Premium** necessária para controle de reprodução) e concluir a conexão OAuth pela tela de Configurações.
- **GitHub, só leitura (SPEC-84):** em *Settings → Developer settings → Fine-grained tokens*, criar um token com validade definida, acesso **só aos repositórios que a Central vai monitorar** e apenas permissões de leitura: *Metadata*, *Issues*, *Pull requests*, *Commit statuses* e *Actions* (o estado de CI vem do `statusCheckRollup`; sem acesso a ele, o CI simplesmente não aparece, sem erro). Repositórios de organizações podem exigir a aprovação do token pelo dono da organização. Guardar o token no cofre e configurá-lo em `GITHUB_READ_TOKEN`, com `GITHUB_API_URL` vazia. Depois do deploy, em **Configurações → Central de Atenção**, a lista mostra os repositórios que o token enxerga: basta marcar os que a Central acompanha (até 10). Para acompanhar outro repositório, inclua-o no token no GitHub e recarregue Configurações.
- **Windy (SPEC-41):** conferir o enquadramento do uso pessoal nos Termos de Uso do Windy; manter `WINDY_EMBED_URL` vazia em produção para usar o embed oficial (`https://embed.windy.com/embed.html`).

---

## 3. Inventário, preservação e rotação de segredos

### 3.1 Inventário completo de variáveis de ambiente

A tabela abaixo cobre 100% das variáveis lidas por `deploy/prod/compose.yaml`, `next.config.ts`, `src/` e `scripts/`:

| Variável | Classificação | Obrigatória em produção? | Geração / Formato | Impacto de perda ou rotação e procedimento |
|---|---|---|---|---|
| `SKOPIA_TAG` | Configuração de release | Sim | SHA curto do commit (`git rev-parse --short HEAD`) | Seleciona a imagem `skopia-prod:${SKOPIA_TAG}` executada por `app` e `migrate`. Atualizada a cada deploy ou rollback. |
| `POSTGRES_USER`, `POSTGRES_DB` | Configuração | Sim (padrão `skopia`) | Identificador alfanumérico simples | Alterar após a criação inicial do volume `skopia-prod-pgdata` **não** altera o banco nem o usuário existentes (o entrypoint da imagem oficial ignora essas variáveis quando o volume já está inicializado). |
| `POSTGRES_PASSWORD` | Segredo crítico | Sim | `openssl rand -hex 24` (use apenas caracteres alfanuméricos/hex; evite `@`, `:`, `/`, `?`, `#`, `%` porque o `deploy/prod/compose.yaml` interpola direto em `DATABASE_URL` sem URL-encoding) | Em volume já existente, trocar no `.env` sem alterar a senha no Postgres quebra `migrate` e `app`. **Rotação:** 1) alterar a senha interativamente sem gravá-la no histórico do shell: `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\password"'`; 2) atualizar `POSTGRES_PASSWORD` no `.env`; 3) reiniciar `app` com `docker compose up -d --wait app`. |
| `DATABASE_URL` | Segredo derivado | Montada automaticamente em `deploy/prod/compose.yaml` | `postgres://<user>:<pass>@db:5432/<db>` (rede interna do Compose) | Derivada de `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`. Não precisa ser declarada no `.env` de produção. |
| `BETTER_AUTH_SECRET` | Segredo crítico | Sim | `openssl rand -base64 32` (chave exclusiva; **nunca** reutilizar em `SPOTIFY_TOKEN_ENCRYPTION_KEY`) | Perda ou rotação (após reiniciar `app`) invalida imediatamente todas as sessões ativas em `session`. A senha do usuário em `account` **não** é perdida — basta fazer login novamente. **Rotação:** gerar nova chave, atualizar `.env`, rodar `docker compose up -d --wait app` e logar de novo. |
| `BETTER_AUTH_URL` | Configuração crítica | Sim | Origem HTTPS pública sem barra final (ex.: `https://skopia.exemplo.com`) | Controla cookies `Secure` do Better Auth e a validação de origem confiável/CSRF do Spotify (`getTrustedAppOrigin()` em `src/lib/spotify/origin.ts`). Origem divergente quebra login e o fluxo OAuth/mutações do Spotify. |
| `AUTH_IP_HEADER` | Configuração de segurança | Fixada em `x-real-ip` no `deploy/prod/compose.yaml` | Nome do cabeçalho sobrescrito pelo Nginx Proxy Manager (`x-real-ip`) | O proxy precisa sobrescrever `X-Real-IP` com `$remote_addr`; caso contrário, clientes podem forjar o IP no rate limit do login (5 tentativas / 60 s em `/sign-in/email`). |
| `KAIRO_API_URL` | Configuração | Para Agenda/Tarefas (F1, F3, F4) | URL base do kairo sem `/api/v1` (ex.: `https://kairo.exemplo.com`) | Se vazia, o app sobe normalmente e as chamadas ao kairo retornam `not_configured`. |
| `KAIRO_API_TOKEN` | Segredo crítico | Para Agenda/Tarefas (F1, F3, F4) | Token gerado no kairo com escopo `"leitura e conclusão"` | **Rotação:** gerar novo token no kairo, atualizar `.env`, reiniciar `app` (`docker compose up -d --wait app`), validar leitura e conclusão de tarefa no painel e revogar o token antigo no kairo. |
| `OPEN_METEO_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://api.open-meteo.com` | Sem segredo; usada apenas em E2E ou proxy local. |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Configuração / Segredo crítico | Para Spotify (F8) | Credenciais do app no Spotify Developer Dashboard | Vazias: o app sobe e o painel informa que o Spotify não está configurado. **Rotação do secret:** regenerar `Client Secret` no Spotify Developer Dashboard, atualizar `.env` e reiniciar `app`. |
| `SPOTIFY_REDIRECT_URI` | Configuração crítica | Para Spotify (F8) | `https://skopia.exemplo.com/api/spotify/auth/callback` (HTTPS obrigatório em produção; `localhost` rejeitado) | Deve coincidir exatamente com o Redirect URI cadastrado no Spotify Developer Dashboard e com a origem de `BETTER_AUTH_URL`. |
| `SPOTIFY_TOKEN_ENCRYPTION_KEY` | Segredo crítico | Para Spotify (F8) | `openssl rand -base64 32` (32 bytes em base64/base64url ou 64 caracteres hex; **separada** de `BETTER_AUTH_SECRET`, conforme ADR 0002) | Cifra `access_token_enc` e `refresh_token_enc` na tabela `spotify_connections` via AES-256-GCM (`src/lib/spotify/crypto.ts`). **Caso de borda:** se perdida ou trocada sem preservar a anterior, o banco restaura normalmente e o app segue saudável, mas `decryptToken` lança `SpotifyCryptoError` (`"Falha ao decifrar token"`); basta desconectar/reconectar o Spotify via OAuth em Configurações. |
| `SPOTIFY_ACCOUNTS_URL`, `SPOTIFY_API_URL` | Configuração | Não (deixar vazias em produção) | Em `NODE_ENV=production`, qualquer valor diferente de `https://accounts.spotify.com` e `https://api.spotify.com` desabilita a integração (`src/lib/spotify/config.ts`) | Manter vazias em produção. |
| `GITHUB_READ_TOKEN` | Segredo | Para a Central de Atenção (F14) | Token *fine-grained* do GitHub, só leitura, limitado aos repositórios monitorados | Vazio: o app sobe e só a Central informa que não está configurada. **Rotação:** gerar novo token no GitHub (mesmas permissões e repositórios), atualizar `.env`, reiniciar `app` (`docker compose up -d --wait app`), conferir a Central e revogar o token antigo. Anotar a validade no cofre: o GitHub expira o token na data escolhida. |
| `GITHUB_API_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://api.github.com` | Sem segredo; usada apenas no E2E (servidor falso). |
| `WINDY_EMBED_URL` | Configuração | Não (deixar vazia em produção) | Vazia → usa `https://embed.windy.com/embed.html` e configura a diretiva CSP `frame-src` em `next.config.ts` | Em produção, qualquer origem diferente da oficial lança `WindyConfigError` (`src/lib/windy/config.ts`). Não precisa ser declarada no `deploy/prod/compose.yaml` nem no `.env` de produção. |
| `SKOPIA_USER_EMAIL`, `SKOPIA_USER_PASSWORD` | Credencial efêmera | Apenas ao rodar `tools/create-user.mjs` | E-mail do dono + senha (12 a 128 caracteres) lida com `read -s` | **Nunca** gravar no `.env` nem no histórico do shell. Reexecutar `tools/create-user.mjs` com o mesmo e-mail redefine a senha e invalida todas as sessões abertas. |
| `SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL` | **Proibidas em produção** | **Nunca definir** | Exclusivas de testes automatizados | Enfraquecem validações de origem do Spotify/Windy ou ativam hooks de teste (`src/app/page.tsx`, `src/lib/spotify/config.ts`, `src/lib/windy/config.ts`). |

> Variáveis internas já controladas pelo `Dockerfile` ou scripts (`NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, `HOSTNAME=0.0.0.0`, `PORT=3000`, `MIGRATIONS_FOLDER=./drizzle`) não precisam ser alteradas em produção. `POSTGRES_PORT` e `NODE_VERSION` são usadas apenas no `compose.yaml` local de desenvolvimento.

### 3.2 Preservação e recuperação de segredos

- **Regra de ouro:** o backup do PostgreSQL **não** contém os segredos do `.env` (guarda apenas o hash da senha do usuário único, sessões e os tokens do Spotify já cifrados com `SPOTIFY_TOKEN_ENCRYPTION_KEY`). Sem os segredos preservados fora do servidor, uma restauração em host novo não reativa kairo nem Spotify automaticamente.
- **Cofre externo:** mantenha uma cópia cifrada de todos os segredos críticos (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `KAIRO_API_TOKEN`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `GITHUB_READ_TOKEN` e a senha do usuário único) e dos parâmetros críticos (`BETTER_AUTH_URL`, `SPOTIFY_REDIRECT_URI`, `KAIRO_API_URL`, `AUTH_IP_HEADER`) num gerenciador de senhas / cofre pessoal fora do servidor de produção e fora do Git.
- **Proteção no host:** o arquivo `.env` deve pertencer apenas ao usuário operacional, com permissão `chmod 600 .env`, nunca versionado no Git e nunca copiado em claro para diretórios compartilhados ou públicos.
- **Isolamento da fábrica:** hosts reais e literais de produção ficam registrados em `.fabrica/producao.txt` e permanecem fora do alcance das etapas automatizadas de agente; toda operação em produção é executada manualmente pelo operador humano.

---

## 4. Backup e restauração verificáveis do PostgreSQL

Todos os comandos abaixo operam sobre o serviço `db` (`skopia-prod-db`, `postgres:19-alpine`) definido em `deploy/prod/compose.yaml` e devem ser executados no diretório de produção do servidor (ex.: `/opt/skopia-prod`).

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
7. **Subir novamente a aplicação** e aguardar o healthcheck:
   ```sh
   docker compose up -d --wait app
   ```
8. **Executar o checklist pós-restauração:**
   - [ ] `docker compose ps` mostra `skopia-prod-db` e `skopia-prod-app` com `Up ... (healthy)` e `curl -fsS https://skopia.exemplo.com/api/health` retorna HTTP `200` com `{"status":"ok","database":"ok"}`.
   - [ ] Login funciona com o usuário único restaurado; preferências (`user_preferences`) e timers (`productivity_timers`) estão íntegros.
   - [ ] Se a `SPOTIFY_TOKEN_ENCRYPTION_KEY` do `.env` for a mesma da época do backup, a conexão Spotify continua operacional; se a chave mudou, desconecte e reconecte o Spotify pelo OAuth em Configurações.

### 4.5 Recuperação em host novo (volume `skopia-prod-pgdata` ausente)

1. Preparar o diretório `/opt/skopia-prod` com `deploy/prod/compose.yaml` (como `compose.yaml`), restaurar o `.env` completo a partir do cofre externo (`chmod 600 .env`) e carregar a imagem `skopia-prod:<tag>` correspondente (construída com `make prod-image` na máquina local e transferida via `docker save | gzip` → `docker load`).
2. Subir apenas o serviço `db` para inicializar o volume limpo:
   ```sh
   docker compose up -d --wait db
   ```
3. Executar os passos 1, 4, 5 e 6 da [Seção 4.4](#44-restauração-completa-no-banco-ativo) para validar e restaurar o `.dump` trazido do armazenamento externo.
4. Executar `docker compose run -T --rm migrate` (que aplica apenas eventuais migrações mais novas que o backup, sem reaplicar o que já existe) e subir a aplicação com `docker compose up -d --wait app`.
5. Executar o [checklist pós-restauração](#44-restauração-completa-no-banco-ativo).

---

## 5. Compatibilidade de migrações do banco

### Mecânica *forward-only* do Drizzle

O skopia aplica migrações antes da troca do `app` por meio do serviço `migrate` (`profiles: [tools]`), que executa `node tools/migrate.mjs` (empacotado a partir de `scripts/migrate.ts`) usando `drizzle-orm/postgres-js/migrator` sobre a pasta `drizzle/`:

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
├── NÃO → A imagem skopia-prod:<rollback-tag> ainda existe no servidor (`docker images skopia-prod`)?
│         ├── SIM → Cenário 1: Rollback só de aplicação (trocar SKOPIA_TAG)
│         └── NÃO → Cenário 3: Fallback reconstruindo a imagem na máquina local (sem restaurar banco)
└── SIM → A imagem skopia-prod:<rollback-tag> ainda existe no servidor (`docker images skopia-prod`)?
          ├── SIM → Cenário 2: Rollback coordenado (restaurar backup pré-deploy + trocar SKOPIA_TAG)
          └── NÃO → Cenário 3: Fallback reconstruindo a imagem na máquina local (com restauração do backup pré-deploy)
```

### Cenário 1 — Rollback só de aplicação

Use quando a release nova não tem migração ou tem apenas migrações retrocompatíveis (*expand*) e os dados no banco estão íntegros.

1. Listar as tags preservadas no servidor e escolher a tag anterior:
   ```sh
   docker images skopia-prod
   ```
2. Atualizar `SKOPIA_TAG` (e reverter eventuais variáveis incompatíveis) no `/opt/skopia-prod/.env`:
   ```sh
   cd /opt/skopia-prod
   sed -i "s/^SKOPIA_TAG=.*/SKOPIA_TAG=<rollback-tag>/" .env
   ```
3. Subir a aplicação com a imagem anterior, aguardando o healthcheck:
   ```sh
   docker compose up -d --wait --wait-timeout 60 app
   ```
4. Executar o [checklist pós-rollback](#checklist-pós-rollback-obrigatório).

### Cenário 2 — Rollback coordenado (aplicação + banco)

Use quando a release nova aplicou uma migração incompatível/destrutiva ou causou corrupção lógica de dados.

1. Parar o container `app`:
   ```sh
   cd /opt/skopia-prod
   docker compose stop app
   ```
2. Restaurar o backup pré-deploy usando os passos 1 e 3–6 da [Seção 4.4](#44-restauração-completa-no-banco-ativo) (validação do dump, backup pré-restauração se aplicável, limpeza integral dos schemas `public` e `drizzle`, `pg_restore --no-owner --no-privileges --exit-on-error` e conferência das tabelas).
3. Atualizar `SKOPIA_TAG` (e reverter eventuais mudanças no `.env`) para a tag anterior:
   ```sh
   sed -i "s/^SKOPIA_TAG=.*/SKOPIA_TAG=<rollback-tag>/" .env
   ```
4. Validar que o migrador da imagem anterior reconhece o banco restaurado (no-op com código `0`) e subir a aplicação:
   ```sh
   docker compose run -T --rm migrate
   docker compose up -d --wait --wait-timeout 60 app
   ```
5. Executar o [checklist pós-rollback](#checklist-pós-rollback-obrigatório) e **registrar o RPO**: todos os dados gravados no banco entre o horário do backup pré-deploy e o rollback foram descartados.

### Cenário 3 — Fallback por rebuild na máquina local

Use quando a tag `skopia-prod:<rollback-tag>` não estiver mais presente no Docker do servidor (por exemplo, após `docker image prune`).

1. Se houver incompatibilidade de schema ou corrupção de dados, parar `app` e restaurar o backup pré-deploy seguindo os passos 1 e 2 do [Cenário 2](#cenário-2--rollback-coordenado-aplicação--banco).
2. Na máquina local, voltar ao commit ou tag anterior, reconstruir a imagem `linux/arm64` e enviá-la ao servidor:
   ```sh
   git checkout <commit-ou-tag-anterior>
   ROLLBACK_TAG="$(git rev-parse --short HEAD)"
   make prod-image
   docker save "skopia-prod:${ROLLBACK_TAG}" | gzip | ssh <host-producao> 'gunzip | docker load'
   ```
3. No servidor (`/opt/skopia-prod`), atualizar `SKOPIA_TAG=<rollback-tag>` no `.env` (e reverter `compose.yaml`/variáveis se necessário) e subir a aplicação:
   ```sh
   sed -i "s/^SKOPIA_TAG=.*/SKOPIA_TAG=<rollback-tag>/" .env
   docker compose up -d --wait --wait-timeout 60 app
   ```
4. Executar o [checklist pós-rollback](#checklist-pós-rollback-obrigatório).

### Checklist pós-rollback obrigatório

- [ ] **Imagem ativa confirmada:** o Image ID do container `skopia-prod-app` coincide com o da tag `skopia-prod:<rollback-tag>`:
  ```sh
  docker inspect --format '{{.Image}}' skopia-prod-app
  docker image inspect --format '{{.Id}}' "skopia-prod:<rollback-tag>"
  ```
- [ ] **Saúde externa e containers limpos:** `docker compose ps` mostra `skopia-prod-db` e `skopia-prod-app` com `Up ... (healthy)` sem portas no host; `curl -fsS https://skopia.exemplo.com/api/health` retorna HTTP `200` com `{"status":"ok","database":"ok"}`; `docker compose logs --tail=50 app` não mostra erros críticos.
- [ ] **Validação funcional:** login funciona e o carrossel/preferências carregam normalmente.
