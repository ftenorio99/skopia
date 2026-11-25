import "server-only";

import { KairoError } from "./errors";

export type KairoConfig = { baseUrl: string; token: string };

/** Variáveis de ambiente (o `process.env` ou um objeto montado nos testes). */
export type KairoEnv = Record<string, string | undefined>;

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

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new KairoError("not_configured", {
      hint: "KAIRO_API_URL precisa ser uma URL http: ou https:.",
    });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new KairoError("not_configured", {
      hint: "KAIRO_API_URL precisa ser uma URL http: ou https:.",
    });
  }

  return { baseUrl: url.replace(/\/$/, ""), token };
}
