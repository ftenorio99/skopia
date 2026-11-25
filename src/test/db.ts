import { sql } from "drizzle-orm";

import { getDb } from "@/db";

// Limpa as tabelas do Better Auth e as preferências no banco de teste (skopia_test).
export async function resetAuthTables() {
  await getDb().execute(
    sql`truncate table "user_preferences", "verification", "session", "account", "user" cascade`,
  );
}
