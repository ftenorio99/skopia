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
  weatherLocation?: unknown;
  nightMode?: unknown;
};

// Grava a linha como está, sem a validação do app. `panels`, `clocks` e `weatherLocation` vão
// como JSON.
export async function setPreferences({
  theme = null,
  accent = null,
  panels,
  clocks,
  weatherLocation,
  nightMode,
}: StoredPreferences) {
  const id = await userId();
  const panelsJson = panels === undefined ? null : JSON.stringify(panels);
  const clocksJson = clocks === undefined ? null : JSON.stringify(clocks);
  const weatherJson = weatherLocation === undefined ? null : JSON.stringify(weatherLocation);
  const nightJson = nightMode === undefined ? null : JSON.stringify(nightMode);
  await sql()`
    insert into user_preferences (user_id, theme, accent, panels, clocks, weather_location, night_mode)
    values (${id}, ${theme}, ${accent}, ${panelsJson}::jsonb, ${clocksJson}::jsonb, ${weatherJson}::jsonb, ${nightJson}::jsonb)
    on conflict (user_id) do update
      set theme = excluded.theme,
          accent = excluded.accent,
          panels = excluded.panels,
          clocks = excluded.clocks,
          weather_location = excluded.weather_location,
          night_mode = excluded.night_mode`;
}

export async function getPreferenceRows() {
  return sql()<{ theme: string | null; accent: string | null; panels: unknown; clocks: unknown }[]>`
    select theme, accent, panels, clocks from user_preferences`;
}

// Local do clima gravado, ou null se a coluna estiver nula ou a linha não existir.
export async function getWeatherLocation(): Promise<unknown> {
  const [row] = await sql()<{ weatherLocation: unknown }[]>`
    select weather_location as "weatherLocation" from user_preferences limit 1`;
  return row?.weatherLocation ?? null;
}

// Modo noturno gravado, ou null se a coluna estiver nula ou a linha não existir.
export async function getNightMode(): Promise<unknown> {
  const [row] = await sql()<{ nightMode: unknown }[]>`
    select night_mode as "nightMode" from user_preferences limit 1`;
  return row?.nightMode ?? null;
}

export async function closeDb() {
  await client?.end();
  client = undefined;
}
