import postgres from "postgres";

import { E2E_USER } from "./test-user";

// Acesso direto ao banco skopia_e2e (E2E_DATABASE_URL) para limpar, gravar e conferir as
// preferências do usuário de teste, inclusive valores que a tela não deixa salvar.

let client: postgres.Sql | undefined;

function sql() {
  if (client) return client;
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL não definida: copie .env.example para .env");
  client = postgres(url, { max: 1, onnotice: () => {} });
  return client;
}

async function userId() {
  const [row] = await sql()<
    { id: string }[]
  >`select id from "user" where email = ${E2E_USER.email}`;
  if (!row) throw new Error("usuário de teste não encontrado: o projeto `setup` rodou?");
  return row.id;
}

export async function clearPreferences() {
  await sql()`delete from user_preferences`;
}

export type StoredPreferences = {
  theme?: string | null;
  accent?: string | null;
  panels?: unknown;
  clocks?: unknown;
};

// Grava a linha como está, sem a validação do app. `panels` e `clocks` vão como JSON.
export async function setPreferences({
  theme = null,
  accent = null,
  panels,
  clocks,
}: StoredPreferences) {
  const id = await userId();
  const panelsJson = panels === undefined ? null : JSON.stringify(panels);
  const clocksJson = clocks === undefined ? null : JSON.stringify(clocks);
  await sql()`
    insert into user_preferences (user_id, theme, accent, panels, clocks)
    values (${id}, ${theme}, ${accent}, ${panelsJson}::jsonb, ${clocksJson}::jsonb)
    on conflict (user_id) do update
      set theme = excluded.theme,
          accent = excluded.accent,
          panels = excluded.panels,
          clocks = excluded.clocks`;
}

export async function getPreferenceRows() {
  return sql()<{ theme: string | null; accent: string | null; panels: unknown; clocks: unknown }[]>`
    select theme, accent, panels, clocks from user_preferences`;
}

export async function closeDb() {
  await client?.end();
  client = undefined;
}
