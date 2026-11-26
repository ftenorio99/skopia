import "server-only";

import { KairoError } from "./errors";

export type KairoConfig = { baseUrl: string; token: string };

/** Variáveis de ambiente (o `process.env` ou um objeto montado nos testes). */
export type KairoEnv = Record<string, string | undefined>;

// Endereço base sem a `/` final, ou `null` se não é uma URL http: ou https: válida.
function baseUrlOrNull(value: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return value.replace(/\/$/, "");
}

// Lida a cada chamada, nunca na importação: o build e os testes rodam sem as variáveis
// (ADR 0006).
export function readKairoConfig(env: KairoEnv = process.env): KairoConfig {
  const url = env.KAIRO_API_URL?.trim() ?? "";
  const token = env.KAIRO_API_TOKEN?.trim() ?? "";

  if (!url) {
    throw new KairoError("not_configured", { hint: "Defina KAIRO_API_URL." });
  }
  if (!token) {
    throw new KairoError("not_configured", { hint: "Defina KAIRO_API_TOKEN." });
  }

  const baseUrl = baseUrlOrNull(url);
  if (baseUrl === null) {
    throw new KairoError("not_configured", {
      hint: "KAIRO_API_URL precisa ser uma URL http: ou https:.",
    });
  }

  return { baseUrl, token };
}

/**
 * Endereço do kairo para o link "Nova tarefa no kairo" (SPEC-16): não exige o token e nunca
 * lança. Vazio ou inválido vira `null`, e o link não aparece.
 */
export function getKairoWebUrl(env: KairoEnv = process.env): string | null {
  const url = env.KAIRO_API_URL?.trim() ?? "";
  return url ? baseUrlOrNull(url) : null;
}
