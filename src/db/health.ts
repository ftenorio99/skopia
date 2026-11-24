import { sql } from "drizzle-orm";

import { getDb, type Database } from "./index";

// Nunca lança: qualquer falha (variável faltando, banco fora do ar) vira `false`.
// O log leva só o nome e a mensagem do erro, nunca a URL do banco.
export async function checkDatabase(db?: Database): Promise<boolean> {
  try {
    await (db ?? getDb()).execute(sql`select 1`);
    return true;
  } catch (error) {
    console.error("db.health:", describeError(error));
    return false;
  }
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "erro desconhecido";
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? `${error.name} (${code})` : error.name;
}
