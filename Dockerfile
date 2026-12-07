# syntax=docker/dockerfile:1
# check=skip=InvalidDefaultArgInFrom

# A versão do Node vem só do .nvmrc: o Makefile e o compose.yaml a passam como
# --build-arg NODE_VERSION. Sem ela, o FROM falha de propósito (por isso o
# check=skip acima, que desliga o aviso de ARG sem valor padrão).
ARG NODE_VERSION

# O estágio `build` roda na plataforma de quem gera a imagem ($BUILDPLATFORM);
# o `runtime` só copia arquivos JS/estáticos puros, permitindo gerar linux/arm64
# a partir de x86_64 sem emulação.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-alpine AS build
ARG NODE_VERSION
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# O Node 25+ não traz mais o corepack; ele é instalado para usar o pnpm do packageManager.
RUN npm install --global corepack@0.36.0 && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
# Scripts de manutenção (migrações e usuário único) empacotados em JS puro: a imagem
# final não tem o node_modules completo nem o tsx. O banner dá `require` aos pacotes
# CommonJS dentro do ESM.
RUN pnpm exec esbuild scripts/migrate.ts scripts/create-user.ts \
      --bundle --platform=node --format=esm --target=node${NODE_VERSION} \
      --outdir=tools --out-extension:.js=.mjs \
      --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"

FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# public/ é opcional: o glob só copia a pasta se ela existir.
COPY --from=build --chown=node:node /app/publi[c] ./public
# Migrações e scripts usados pelo serviço migrate e pelo `node tools/create-user.mjs`.
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/tools ./tools
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
