# Comandos do projeto. A versão do Node fica só no .nvmrc.

# Variáveis locais do .env (se existir) ficam visíveis para os alvos e os comandos que eles rodam.
-include .env
export

NODE_VERSION := $(shell cat .nvmrc)
export NODE_VERSION

IMAGE := skopia:local

.PHONY: install dev lint format test e2e screenshots build image release-images up down db-up db-down db-migrate db-generate user-create ds-tokens

install:
	pnpm install --frozen-lockfile

dev:
	pnpm dev

lint:
	pnpm lint
	pnpm format:check
	pnpm typecheck

format:
	pnpm format

# Sobe o banco antes, porque os testes do projeto `db` rodam contra um Postgres real
# (banco skopia_test).
test: db-up
	pnpm test

# Testes de ponta a ponta (Playwright) contra o build de produção na porta 3100 e o banco
# skopia_e2e (ADR 0003). O install do Chromium não baixa de novo se ele já estiver instalado.
# E2E_ARGS passa argumentos ao Playwright; o CI roda uma parte por máquina com
# `make e2e E2E_ARGS=--shard=1/4` (#106). Sem E2E_ARGS, roda a suíte inteira.
e2e: db-up
	pnpm exec playwright install chromium
	pnpm e2e $(E2E_ARGS)

screenshots: db-up
	pnpm exec playwright install chromium
	pnpm exec playwright test -c playwright.telas.config.ts

build:
	pnpm build

image:
	docker build --build-arg NODE_VERSION=$(NODE_VERSION) -t $(IMAGE) .

# Gera a imagem de produção para o servidor (linux/arm64), sem emulação: o estágio build
# roda em $BUILDPLATFORM. O app-publish (repositório stoa) chama com a TAG do commit.
release-images:
	@test -n "$(TAG)" || { echo "Informe a TAG: make release-images TAG=<sha>" >&2; exit 1; }
	docker buildx build --platform linux/arm64 --build-arg NODE_VERSION=$(NODE_VERSION) -t skopia-prod:$(TAG) --load .

# Sobe o banco, aplica as migrações (serviço migrate) e o app, esperando o healthcheck.
up:
	docker compose up -d --build --wait

down:
	docker compose down

# Sobe só o Postgres e sai quando o healthcheck passar. Repetir com o banco de pé não dá erro.
db-up:
	docker compose up -d --wait db

# Para e remove os containers; o volume com os dados continua.
db-down:
	docker compose down

# Aplica as migrações de drizzle/ no banco de DATABASE_URL.
db-migrate:
	pnpm db:migrate

# Gera em drizzle/ uma migração nova a partir de src/db/schema.ts.
db-generate:
	pnpm db:generate

# Cria o usuário único ou redefine a senha dele, com SKOPIA_USER_EMAIL e SKOPIA_USER_PASSWORD.
user-create:
	pnpm exec tsx scripts/create-user.ts

# Gera docs/design-system/tokens.json a partir de src/lib/cabine-v2/tokens.ts (SPEC-93). O
# design system "Skopia Cabine" é republicado a partir desse arquivo; ninguém edita token lá.
ds-tokens:
	pnpm exec tsx scripts/ds-tokens.ts
	pnpm exec prettier --write docs/design-system/tokens.json
