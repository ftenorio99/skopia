import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "@/db";
import * as schema from "@/db/schema";

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

// Atrás de um proxy reverso que sobrescreve o cabeçalho (ex.: `X-Real-IP`), o limite
// de tentativas passa a contar pelo cliente real. Sem a variável, fica o padrão do
// Better Auth (ADR 0002).
export function advancedOptions(ipHeader: string | undefined) {
  const header = ipHeader?.trim();
  if (!header) return undefined;
  return { ipAddress: { ipAddressHeaders: [header] } };
}

function createAuth(secret: string) {
  return betterAuth({
    secret,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    // Usuário único: sem cadastro e sem "esqueci a senha". A conta nasce e tem a
    // senha redefinida pelo `make user-create`.
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
    },
    // 30 dias, renovada no máximo uma vez por dia de uso.
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    // Ligado também em desenvolvimento. Só vale para requisições HTTP, não para as
    // chamadas `auth.api.*` feitas no servidor.
    rateLimit: {
      enabled: true,
      storage: "memory",
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
      },
    },
    advanced: advancedOptions(process.env.AUTH_IP_HEADER),
    // O Better Auth valida o formato do e-mail antes de passar para minúsculas, e os
    // espaços em volta dariam 400. Aparado aqui, o login compara como o script de usuário.
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email" || typeof ctx.body?.email !== "string") return;
        return { context: { body: { ...ctx.body, email: ctx.body.email.trim() } } };
      }),
    },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

// Em desenvolvimento o hot reload reavalia o módulo; guardar a instância em globalThis
// mantém a contagem do limite de tentativas e evita recriar a configuração.
const globalForAuth = globalThis as unknown as { skopiaAuth?: Auth };

let auth: Auth | undefined;

// Criada só na primeira chamada, como o getDb(): o `next build` funciona sem
// BETTER_AUTH_SECRET e sem DATABASE_URL, e o app nunca sobe com um segredo padrão.
export function getAuth(): Auth {
  if (auth) return auth;
  if (globalForAuth.skopiaAuth) {
    auth = globalForAuth.skopiaAuth;
    return auth;
  }

  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET não definida: copie .env.example para .env");
  }

  auth = createAuth(secret);
  if (process.env.NODE_ENV !== "production") globalForAuth.skopiaAuth = auth;
  return auth;
}
