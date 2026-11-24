import { test as setup } from "@playwright/test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { getDb } from "@/db";
import { createOrResetUser } from "@/lib/auth/create-user";

import { E2E_USER } from "./test-user";

// Bancos que o e2e nunca toca: o de desenvolvimento e o do Vitest (ADR 0003).
const PROTECTED_DATABASES = ["skopia", "skopia_test"];

// Prepara o banco skopia_e2e antes dos testes: cria se faltar (funciona com volumes
// antigos, sem depender do init do Postgres), aplica as migrações, limpa as tabelas do
// Better Auth e cria o usuário de teste.
setup("prepara o banco e o usuário de teste", async () => {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL não definida: copie .env.example para .env");

  const databaseName = decodeURIComponent(new URL(url).pathname.slice(1));
  if (PROTECTED_DATABASES.includes(databaseName)) {
    throw new Error(`E2E_DATABASE_URL aponta para o banco ${databaseName}: use o skopia_e2e`);
  }

  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  const admin = postgres(maintenance.toString(), { max: 1, onnotice: () => {} });
  try {
    const [existing] = await admin`select 1 from pg_database where datname = ${databaseName}`;
    if (!existing) await admin`create database ${admin(databaseName)}`;
  } finally {
    await admin.end();
  }

  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  } finally {
    await client.end();
  }

  // O getDb() e o createOrResetUser() leem DATABASE_URL na primeira chamada.
  process.env.DATABASE_URL = url;
  const db = getDb();
  try {
    await db.execute(sql`truncate table "verification", "session", "account", "user" cascade`);
    await createOrResetUser(E2E_USER);
  } finally {
    await db.$client.end();
  }
});
