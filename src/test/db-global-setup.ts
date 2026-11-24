import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Roda uma vez antes do projeto `db`: aplica as migrações no banco de teste e faz o app
// (getDb) apontar para ele, para os testes nunca tocarem no banco de desenvolvimento.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    const message = "TEST_DATABASE_URL não definida: copie .env.example para .env";
    // O Vitest pode esconder a mensagem ao formatar erros do globalSetup.
    console.error(message);
    throw new Error(message);
  }
  if (new URL(url).pathname === "/skopia") {
    const message = "TEST_DATABASE_URL aponta para o banco skopia: use o skopia_test";
    console.error(message);
    throw new Error(message);
  }

  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  } finally {
    await client.end();
  }

  process.env.DATABASE_URL = url;
}
