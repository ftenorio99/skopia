import { defineConfig } from "drizzle-kit";

// O `drizzle-kit generate` só lê o schema; a URL é usada pelos comandos que falam
// com o banco (ex.: `drizzle-kit studio`).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
