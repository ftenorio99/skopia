# Comandos do projeto. A versão do Node fica só no .nvmrc.
NODE_VERSION := $(shell cat .nvmrc)
export NODE_VERSION

IMAGE := skopia:local

.PHONY: install dev lint format test build image up down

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

test:
	pnpm test

build:
	pnpm build

image:
	docker build --build-arg NODE_VERSION=$(NODE_VERSION) -t $(IMAGE) .

up:
	docker compose up -d --build --wait

down:
	docker compose down
