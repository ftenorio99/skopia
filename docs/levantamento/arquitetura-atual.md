# Arquitetura atual do Focus Dock

## Stack

| Item | Versão no Focus Dock |
|---|---|
| Runtime | Node 22 (Docker `node:22-alpine`) |
| Framework | Next.js 16.1.6, React 19.2.4 |
| Estilo | Tailwind CSS 4, shadcn/ui (58 componentes copiados, 45 sem uso) |
| Autenticação | Better Auth 1.6, só provedor Google |
| Banco | PostgreSQL com Drizzle 0.45 (4 migrações) |
| Validação | Zod 4 |
| Testes | Vitest: 20 arquivos, 69 casos, só em `lib/` (nenhum de componente, nenhum ponta a ponta) |
| Gerenciador | pnpm 10 |

As versões do skopia serão escolhidas na hora, pela regra do `AGENTS.md`, e não copiadas daqui.

## Desenho

Monólito Next.js modular, descrito em `ARCHITECTURE.md`: rotas autenticam, validam com Zod, chamam uma operação e traduzem o resultado para HTTP. As integrações ficam em `lib/` como gateways. Os erros esperados seguem um contrato único (`OperationError`, com código, categoria, mensagem e dica), em `lib/operations/errors.ts` e `lib/http/operation-response.ts`.

O cliente é uma página única (`app/page.tsx`) com o carrossel. Um runtime no navegador (`lib/dock-runtime.ts`, `components/dock-runtime-provider.tsx`) agenda a atualização de cada fonte, deduplica assinantes, pausa fontes de painéis invisíveis e expõe estados (`loading`, `ready`, `stale`, `error`, `paused`, `unauthorized`).

## Autenticação e segredos

- Login: Google pelo Better Auth, com escopos `calendar.readonly` e `tasks` (`lib/auth.ts`). O token do Google, guardado cifrado pelo Better Auth na tabela `account`, é o mesmo usado para ler a agenda e as tarefas (`lib/google-oauth.ts`).
- Não há lista de contas permitidas nem bloqueio de cadastro: qualquer conta Google que passe pelo app OAuth cria um usuário. Se o app OAuth estiver em modo de teste no Google, só os usuários de teste entram; isso não está no código (ver [execucao.md](execucao.md)).
- Segredos das outras integrações: tabela `user_integration_secrets`, cifrados com AES-256-GCM e chave derivada de `APP_ENCRYPTION_KEY` (ou, na falta dela, do `BETTER_AUTH_SECRET`).
- Hosts permitidos para Home Assistant e Jellyfin por variável de ambiente (`HOME_ASSISTANT_ALLOWED_HOSTS`, `JELLYFIN_ALLOWED_HOSTS`), com testes contra credencial na URL e endpoints de metadados (`lib/operations/*-policy.ts`).

## Dados

Tabelas em `db/schema.ts`:

| Tabela | Conteúdo |
|---|---|
| `user`, `session`, `account`, `verification` | Better Auth |
| `user_profiles` | Preferências por usuário (28 colunas: clima, calendários, casa, modo noturno, produtividade, aparência, painéis, relógios) |
| `productivity_sessions` | Estado do pomodoro e do timer por usuário, para continuar entre dispositivos |
| `user_integration_secrets` | Segredos cifrados por usuário, provedor e chave |

## Rotas de API

37 rotas em `app/api/`. Agrupadas:

| Grupo | Rotas | Métodos |
|---|---|---|
| Autenticação | `auth/[...all]` | Better Auth |
| Saúde | `health` | GET |
| Perfil e produtividade | `profile`, `productivity/session` | GET, PATCH, DELETE |
| Google | `calendar-events`, `calendar-list`, `google-tasks` | GET; tarefas também POST e PATCH |
| Clima | `weather` | GET |
| Spotify | `spotify-control`, `spotify-devices`, `spotify-now-playing`, `spotify-playlists`, `spotify/auth/{start,callback,status,disconnect}` | GET, POST |
| Home Assistant | `home-assistant/{catalog,entities,service}`, `integrations/home-assistant` | GET, POST, PATCH, DELETE |
| Jellyfin | `jellyfin/{movies,movies/filters,movies/[id]/playback-info,music,music/filters,playback,stream/[id],audio/[id],image/[id],subtitles/[id]/[index]}`, `integrations/jellyfin` | GET, POST, DELETE |
| Finanças | `finance/{summary,auth/login,auth/me}` | GET, POST, DELETE |
| Voz | `live/session`, `realtime/session` (sem uso), `integrations/openai` | POST, GET, PATCH, DELETE |

## Deploy

- `push` na `main` → GitHub Actions (`docker-publish.yml`: lint, typecheck, testes, build) → imagem `ghcr.io/blackboxinovacao-tech/smart-desk-dock-ui:main`.
- `deploy/README.md` descreve um Ubuntu na tailnet com Watchtower puxando a imagem e Postgres no próprio Compose. Hoje o app responde em `dock.blackboxinovacao.com.br`, no IP do servidor Hetzner do kairo (`/api/health` responde `{"status":"ok","database":"ok"}` em 2026-11-22). Se o Watchtower ainda roda lá, todo merge na `main` vai direto para produção, sem portão.

## Documentação do repositório

| Documento | Observação |
|---|---|
| `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` | Produto e sistema visual: princípios bons e aproveitáveis ("glanceable, not engaging", ações de 1 a 2 toques, tecnologia calma, paisagem primeiro) |
| `ARCHITECTURE.md` | Atual e coerente com o código |
| `AGENTS.md` (326 linhas), `CLAUDE.md` (189 linhas) | Regras para agentes, sobrepostas e em parte desatualizadas (o `CLAUDE.md` ainda descreve configuração por variável de ambiente) |
| `TODO.md` | Backlog com itens marcados como feitos |
| `USER_PROFILES_AUTH_PLAN.md`, `CONFIGURATION_PROFILE_MAPPING.md` | Planos da migração para perfis por usuário, já executada |
| `TUYA_CLOUD_VIABILITY_GATE.md` | Avaliação encerrada: manter o Home Assistant |
