# SPEC-52: Deploy produtivo e configuração das integrações reais (kairo, Open-Meteo, Spotify OAuth em HTTPS, Windy e usuário único)

**Issue:** #52 · **PRD:** base, F8, F10 (Item 23 · M5) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-06

## Contexto
A issue #52 corresponde ao Item 23 do fatiamento do Marco M5 (Consolidação operacional) em `docs/prd.md`. Com a compatibilidade PWA standalone (#49), o isolamento de falhas por painel (#50) e o runbook operacional em `docs/runbook.md` (#51) já entregues na `main`, esta demanda operacional executa o primeiro deploy produtivo do skopia e configura as integrações reais como pré-requisito para a homologação integrada em dispositivo físico (#53).

Conforme o `docs/prd.md` e a definição do mantenedor na issue #52, o deploy é manual e executado pelo operador humano no servidor de produção, sem obrigatoriedade de artefatos versionados ou PR de código, preservando o Focus Dock em funcionamento até a aprovação humana explícita na #53.

## Objetivo
O skopia está implantado em produção atrás de proxy reverso HTTPS com todas as integrações reais configuradas e validadas (usuário único, kairo, Open-Meteo, Spotify OAuth e Windy), sem afetar o Focus Dock em operação e com evidências registradas na issue #52 para liberar a #53.

## Comportamento esperado
A execução segue diretamente o `docs/runbook.md` (Seções 1, 2.1, 2.3, 2.4 e 3), sem alteração obrigatória no repositório:

1. **Proxy reverso HTTPS e convivência com o Focus Dock:** o operador configura um proxy reverso TLS/HTTPS (Caddy ou Nginx) dedicado ao domínio do skopia apontando para `http://127.0.0.1:3000`, sem alterar domínio, proxy, portas ou repositório do Focus Dock. O proxy encaminha `Host`, `X-Forwarded-Proto: https` e `X-Forwarded-Host` coerentes com `BETTER_AUTH_URL`, sobrescreve o cabeçalho definido em `AUTH_IP_HEADER` (ex.: `x-real-ip`) com o IP real da conexão TCP e mantém `/api/auth/*`, `/api/health`, `/manifest.webmanifest`, `/favicon.ico` e `/icons/*` acessíveis e sem cache agressivo.
2. **Primeiro deploy (`docs/runbook.md`, Seção 2.1):** clonar o repositório em commit ou tag aprovado da `main`, criar `.env` com `chmod 600` fora do Git, conferir ausência de variáveis de teste/E2E (`SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL`), executar `make up` para subir `db`, `migrate` e `app` com healthchecks saudáveis e taguear a imagem inicial como `skopia:release-<sha>`.
3. **Preservação de segredos (`docs/runbook.md`, Seção 3.2):** salvar cópia cifrada de todos os segredos e parâmetros críticos (`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `KAIRO_API_TOKEN`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_TOKEN_ENCRYPTION_KEY`, senha do usuário único, `BETTER_AUTH_URL`, `SPOTIFY_REDIRECT_URI`, `KAIRO_API_URL`, `AUTH_IP_HEADER`) em cofre pessoal externo, fora do servidor e fora do Git.
4. **Usuário único (`docs/runbook.md`, Seção 2.1, passo 6):** criar o usuário único com `SKOPIA_USER_EMAIL` e senha lida via `read -s` executando `docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs`, sem gravar essas credenciais no `.env` nem no histórico do shell, e validar o login real na URL HTTPS de produção.
5. **Configuração e validação das integrações (`docs/runbook.md`, Seções 2.3 e 2.4):**
   - **kairo:** gerar token no kairo com escopo `"leitura e conclusão"`, configurar `KAIRO_API_URL` (sem `/api/v1`) e `KAIRO_API_TOKEN` no `.env`, validar carregamento de agenda/tarefas e conclusão de uma tarefa.
   - **Open-Meteo e preferências:** manter `OPEN_METEO_URL` vazia (usando `https://api.open-meteo.com`), configurar em **Configurações** o local do clima e o horário do modo noturno após o primeiro login, e validar o painel Clima.
   - **Spotify OAuth em HTTPS:** cadastrar o app no Spotify Developer Dashboard em *Development Mode*, registrar exatamente `SPOTIFY_REDIRECT_URI` em HTTPS (`https://<dominio-skopia>/api/spotify/auth/callback`), incluir a conta **Spotify Premium** na allowlist, manter `SPOTIFY_ACCOUNTS_URL` e `SPOTIFY_API_URL` vazias e concluir a conexão OAuth em **Configurações**.
   - **Windy:** manter `WINDY_EMBED_URL` vazia (usando `https://embed.windy.com/embed.html`) e validar o carregamento do mapa no painel Mapa Windy.
6. **Caso de erro ou necessidade de alteração no repositório:** se durante o deploy surgir impedimento técnico concreto que exija mudança no repositório, a necessidade deve ser justificada na issue #52 antes de qualquer implementação; não havendo impedimento, nenhum código ou PR de código é produzido.
7. **Preservação do Focus Dock:** o Focus Dock permanece disponível e em funcionamento normal em produção durante e após toda a execução da #52.

## Telas
nenhuma (Interface: não)

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Pilha em produção saudável: `docker compose ps` mostra `db` e `app` com `Up ... (healthy)` e `migrate` com `Exited (0)`; `curl -fsS http://127.0.0.1:3000/api/health` e `curl -fsS https://<dominio-skopia>/api/health` retornam HTTP `200` com `{"status":"ok","database":"ok"}`; logs de `migrate` e `app` sem erros críticos. | manual — saída dos comandos `docker compose ps`, `curl` local/HTTPS e `docker compose logs --tail=50 migrate app` registrada pelo operador na issue |
| CA2 | Segurança, proxy e segredos: `.env` com `chmod 600` sem variáveis de teste/E2E (`SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS`, `PLAYWRIGHT_TEST`, `E2E_TEST`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL`); proxy reverso HTTPS encaminha `Host`, `X-Forwarded-Proto: https`, `X-Forwarded-Host` e sobrescreve `AUTH_IP_HEADER`; segredos e parâmetros críticos guardados no cofre externo. | manual — conferência do `.env`, da configuração do proxy reverso e confirmação de guarda no cofre externo pelo operador |
| CA3 | Usuário único e login: usuário único criado via `tools/create-user.mjs` (sem `SKOPIA_USER_EMAIL`/`SKOPIA_USER_PASSWORD` no `.env`) e login real em `https://<dominio-skopia>/login` conclui com redirecionamento para o carrossel. | manual — execução do comando de criação e login real validados pelo operador na URL HTTPS de produção |
| CA4 | Integração kairo: `KAIRO_API_URL` (sem `/api/v1`) e `KAIRO_API_TOKEN` (escopo `"leitura e conclusão"`) configurados; painéis de agenda/tarefas exibem dados reais e a conclusão de uma tarefa funciona sem erro de permissão. | manual — leitura e conclusão de tarefa verificadas pelo operador no skopia em produção |
| CA5 | Open-Meteo e preferências iniciais: `OPEN_METEO_URL` vazia, local do clima e horário do modo noturno definidos em **Configurações**, e painel Clima exibindo previsão real. | manual — configuração em Configurações e carregamento do painel Clima verificados pelo operador |
| CA6 | Spotify OAuth em HTTPS: app configurado no Spotify Developer Dashboard em *Development Mode* com `SPOTIFY_REDIRECT_URI` em HTTPS idêntico ao `.env` e conta Spotify Premium na allowlist; `SPOTIFY_ACCOUNTS_URL` e `SPOTIFY_API_URL` vazias; conexão OAuth concluída em **Configurações** e painel Spotify operacional. | manual — fluxo OAuth HTTPS concluído em Configurações e carregamento do painel Spotify verificados pelo operador |
| CA7 | Mapa Windy: `WINDY_EMBED_URL` vazia e painel Mapa Windy carregando o embed oficial (`https://embed.windy.com/embed.html`) sem bloqueio de CSP. | manual — carregamento do painel Mapa Windy verificado pelo operador em produção |
| CA8 | Preservação do Focus Dock: Focus Dock permanece acessível e operando normalmente em produção durante e após o deploy do skopia, sem alteração em seu domínio, proxy ou repositório. | manual — disponibilidade do Focus Dock verificada pelo operador após a subida do skopia |

## Fora de escopo
- Homologação integrada em dispositivo físico (iPhone 8 LCD em modo standalone, ciclo completo dia/noite, interrupções e recuperação de rede) e decisão humana de substituição/desligamento do Focus Dock — pertencem à issue #53.
- Criação de artefatos versionados (scripts, overrides de Compose ou alterações de código) sem necessidade concreta identificada e justificada previamente na issue.
- Execução automatizada de comandos em produção por agente (vedada pelo `AGENTS.md` e por `docs/runbook.md`).

## Desenho técnico
**Arquivos e módulos:** nenhum arquivo de código ou infraestrutura precisa ser criado ou alterado no repositório; a execução usa diretamente `compose.yaml`, `Dockerfile`, `Makefile`, `.nvmrc`, `.env.example` e `docs/runbook.md` já presentes na `main`. Caso surja impedimento técnico concreto durante o deploy, qualquer alteração no repositório deve ser justificada na issue #52 antes de ser implementada.

**Dados:** banco PostgreSQL inicializado pelo serviço `db` (`postgres:19-alpine`, volume `skopia-pgdata`) com migrações de `drizzle/` aplicadas automaticamente pelo serviço `migrate` (`node tools/migrate.mjs`), usuário único criado via `node tools/create-user.mjs` e preferências/tokens do Spotify persistidos em `user_preferences` e `spotify_connections`.

**Interfaces:** rota `GET /api/health`, endpoints Better Auth em `/api/auth/*` e callback OAuth do Spotify em `/api/spotify/auth/callback` servidos por `app` em `http://127.0.0.1:3000` atrás do proxy reverso HTTPS.

**Decisões:**
- **Formato da entrega e evidências de aceite (recomendação da triagem):** estruturar a spec da #52 como um checklist operacional verificável baseado em `docs/runbook.md` (primeiro deploy, criação do usuário único, configuração e validação de kairo, Open-Meteo, Spotify OAuth em HTTPS e Windy, preservação do Focus Dock e registro de evidências), sem exigir PR de código — porque a resposta na issue confirmou que a #52 é demanda operacional sem obrigatoriedade de artefatos versionados ou PR, e o `docs/prd.md` estabelece deploy manual. Alternativa descartada: criar artefatos extras (como overrides de Compose ou scripts) sem necessidade concreta identificada.

**Fontes da documentação:**
- Documentação interna do repositório — `docs/runbook.md`, `compose.yaml` e `.env.example` (verificados localmente na branch).

**ADR:** nenhum.

## Testes
Não há alteração de código nem novos testes automatizados nesta issue. A validação ocorre pela execução integral do checklist operacional do `docs/runbook.md` (Seções 2.1, 2.3 e 2.4) pelo operador em produção, registrando as evidências dos critérios CA1 a CA8 na issue #52.

## Passos de produção
1. Configurar o proxy reverso HTTPS isolado para o skopia apontando para `http://127.0.0.1:3000`, mantendo o Focus Dock intocado.
2. Clonar o repositório em commit/tag aprovado da `main`, criar `.env` (`chmod 600`) com os valores de produção e sem variáveis de teste/E2E, e salvar os segredos no cofre externo.
3. Subir a pilha com `make up` e taguear `skopia:release-<sha>`.
4. Criar o usuário único com `docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs` via `read -s`.
5. Configurar e validar kairo (`KAIRO_API_URL`, `KAIRO_API_TOKEN`), Open-Meteo e preferências em **Configurações**, Spotify Developer Dashboard + OAuth em HTTPS e Windy, confirmando a saúde (`/api/health`) e a permanência do Focus Dock, e registrar as evidências na issue #52.

## Riscos e dúvidas
- **Convivência com o Focus Dock:** erro na configuração de domínio, porta ou proxy reverso pode afetar o Focus Dock antes da #53; mitigado usando domínio/bloco de proxy dedicado ao skopia e mantendo o Focus Dock intacto.
- **Cabeçalhos de proxy e Spotify OAuth:** ausência ou divergência de `BETTER_AUTH_URL`, `SPOTIFY_REDIRECT_URI`, `X-Forwarded-Proto: https`, `X-Forwarded-Host` ou sobrescrita de `AUTH_IP_HEADER` quebra login, rate limit ou callback OAuth do Spotify; mitigado seguindo os requisitos da Seção 1 e da Seção 3.1 de `docs/runbook.md`.
- **Necessidade imprevista de ajuste no repositório:** caso o ambiente real revele impedimento técnico que exija mudança no repositório, a justificativa será apresentada na issue #52 antes de qualquer implementação.

## Histórico
- 2026-12-06: criação.
