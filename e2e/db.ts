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

export async function clearSpotify() {
  await sql()`delete from spotify_oauth_states`;
  await sql()`delete from spotify_connections`;
}

export async function expireSpotifyAccessToken() {
  const id = await userId();
  await sql()`update spotify_connections set expires_at = now() where user_id = ${id}`;
}

export async function setSpotifyScope(scope: string) {
  const id = await userId();
  await sql()`update spotify_connections set scope = ${scope} where user_id = ${id}`;
}

export type StoredPreferences = {
  theme?: string | null;
  accent?: string | null;
  panels?: unknown;
  clocks?: unknown;
  weatherLocation?: unknown;
  nightMode?: unknown;
  pomodoroDurations?: unknown;
  productivityAlerts?: unknown;
  identity?: string | null;
  attentionRepos?: unknown;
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
  pomodoroDurations,
  productivityAlerts,
  identity = null,
  attentionRepos,
}: StoredPreferences) {
  const id = await userId();
  const panelsJson = panels === undefined ? null : JSON.stringify(panels);
  const clocksJson = clocks === undefined ? null : JSON.stringify(clocks);
  const weatherJson = weatherLocation === undefined ? null : JSON.stringify(weatherLocation);
  const nightJson = nightMode === undefined ? null : JSON.stringify(nightMode);
  const pomodoroJson = pomodoroDurations === undefined ? null : JSON.stringify(pomodoroDurations);
  const alertsJson = productivityAlerts === undefined ? null : JSON.stringify(productivityAlerts);
  const attentionJson = attentionRepos === undefined ? null : JSON.stringify(attentionRepos);
  await sql()`
    insert into user_preferences (user_id, theme, accent, panels, clocks, weather_location, night_mode, pomodoro_durations, productivity_alerts, identity, attention_repos)
    values (${id}, ${theme}, ${accent}, ${panelsJson}::jsonb, ${clocksJson}::jsonb, ${weatherJson}::jsonb, ${nightJson}::jsonb, ${pomodoroJson}::jsonb, ${alertsJson}::jsonb, ${identity}, ${attentionJson}::jsonb)
    on conflict (user_id) do update
      set theme = excluded.theme,
          accent = excluded.accent,
          panels = excluded.panels,
          clocks = excluded.clocks,
          weather_location = excluded.weather_location,
          night_mode = excluded.night_mode,
          pomodoro_durations = excluded.pomodoro_durations,
          productivity_alerts = excluded.productivity_alerts,
          identity = excluded.identity,
          attention_repos = excluded.attention_repos`;
}

export async function getPreferenceRows() {
  return sql()<{ theme: string | null; accent: string | null; panels: unknown; clocks: unknown }[]>`
    select theme, accent, panels, clocks from user_preferences`;
}

// Dono, identidade e cor de ação de cada linha de preferências (SPEC-64).
export async function getIdentityRows() {
  return sql()<{ userId: string; identity: string | null; accent: string | null }[]>`
    select user_id as "userId", identity, accent from user_preferences order by user_id`;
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

// Durações do pomodoro gravadas, ou null se a coluna estiver nula ou a linha não existir.
export async function getPomodoroDurations(): Promise<unknown> {
  const [row] = await sql()<{ value: unknown }[]>`
    select pomodoro_durations as "value" from user_preferences limit 1`;
  return row?.value ?? null;
}

// Pomodoro e timer (SPEC-37): linhas de productivity_timers, gravadas sem a validação do app.
export type TimerRow = {
  kind: string;
  mode?: string | null;
  status: string;
  durationMs: number;
  endsAt?: Date | null;
  remainingMs?: number | null;
  completedFocus?: number;
};

export async function clearProductivity() {
  await sql()`delete from productivity_timers`;
  await sql()`delete from "user" where email = ${OTHER_USER_EMAIL}`;
}

export async function setTimerRow(row: TimerRow, owner?: string) {
  const id = owner ?? (await userId());
  await sql()`
    insert into productivity_timers
      (user_id, kind, mode, status, duration_ms, ends_at, remaining_ms, completed_focus)
    values (${id}, ${row.kind}, ${row.mode ?? null}, ${row.status}, ${row.durationMs},
      ${row.endsAt ?? null}, ${row.remainingMs ?? null}, ${row.completedFocus ?? 0})
    on conflict (user_id, kind) do update
      set mode = excluded.mode,
          status = excluded.status,
          duration_ms = excluded.duration_ms,
          ends_at = excluded.ends_at,
          remaining_ms = excluded.remaining_ms,
          completed_focus = excluded.completed_focus`;
}

export type StoredTimer = {
  mode: string | null;
  status: string;
  durationMs: number;
  endsAt: Date | null;
  remainingMs: number | null;
  completedFocus: number;
};

export async function getTimerRow(kind: string, owner?: string): Promise<StoredTimer | null> {
  const id = owner ?? (await userId());
  const [row] = await sql()<StoredTimer[]>`
    select mode, status, duration_ms as "durationMs", ends_at as "endsAt",
      remaining_ms as "remainingMs", completed_focus as "completedFocus"
    from productivity_timers where user_id = ${id} and kind = ${kind}`;
  return row ?? null;
}

const OTHER_USER_EMAIL = "outro@skopia.test";

// Segundo usuário, só no banco, para conferir que a API não alcança a linha dele (CA26).
export async function createOtherUser(): Promise<string> {
  const id = "e2e-outro-usuario";
  await sql()`
    insert into "user" (id, name, email) values (${id}, 'Outro', ${OTHER_USER_EMAIL})
    on conflict (id) do nothing`;
  return id;
}

export async function closeDb() {
  await client?.end();
  client = undefined;
}
