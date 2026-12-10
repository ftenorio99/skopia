// Tabelas do Better Auth 1.7 (user, session, account, verification), no formato que a
// CLI dele gera para o Drizzle (`auth generate --adapter drizzle --dialect postgresql`),
// conferidas com as definições do @better-auth/core 1.7.27. As tabelas pertencem ao
// Better Auth (ADR 0002): mude só junto com uma versão nova dele. A `user_preferences`
// é do skopia.
import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  jsonb,
  integer,
  primaryKey,
} from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// Preferências do usuário (ADR 0005): uma linha por usuário e uma coluna por preferência,
// todas nuláveis (nulo = nunca escolhido, vale o padrão). Sem enum no banco: a validação
// fica em src/lib/preferences/, que transforma valor desconhecido em alerta.
export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  theme: text("theme"),
  accent: text("accent"),
  // { order: string[], hidden: string[], initial: string }, validado pela forma ao ler.
  panels: jsonb("panels"),
  // Array<{ timeZone: string; label: string | null }>, validado em src/lib/preferences/.
  clocks: jsonb("clocks"),
  // { name: string; latitude: number; longitude: number; timeZone: string }, validado em src/lib/preferences/.
  weatherLocation: jsonb("weather_location"),
  // { enabled: boolean; start: "HH:MM"; end: "HH:MM" }, validado em src/lib/preferences/.
  nightMode: jsonb("night_mode"),
  // { focus: number; shortBreak: number; longBreak: number } em minutos (1 a 180), validado em
  // src/lib/preferences/.
  pomodoroDurations: jsonb("pomodoro_durations"),
  // { alertMode: "visual" | "visual-vibration" | "visual-sound", notifyOnComplete: boolean },
  // validado em src/lib/preferences/.
  productivityAlerts: jsonb("productivity_alerts"),
  // Identidade visual do Cabine v2: "precision" | "ambient" | "cockpit" (SPEC-63, ADR 0008),
  // validada em src/lib/preferences/; nulo vale "cockpit".
  identity: text("identity"),
  // string[] de até 10 repositórios `dono/nome` da Central de Atenção (SPEC-85), validado em
  // src/lib/preferences/; nulo vale lista vazia.
  attentionRepos: jsonb("attention_repos"),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

// Estado do pomodoro e do timer (SPEC-37): uma linha por usuário e por `kind`, bloqueada na
// transação de cada leitura e ação. Colunas em text sem enum, validadas em
// src/lib/productivity/parse-row.ts, como as preferências (ADR 0005).
export const productivityTimers = pgTable(
  "productivity_timers",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // "pomodoro" | "timer"
    kind: text("kind").notNull(),
    // Pomodoro: "focus" | "short-break" | "long-break"; timer: nulo.
    mode: text("mode"),
    // "idle" | "running" | "paused" | "completed"
    status: text("status").notNull(),
    // Duração da contagem atual (no timer, a escolhida).
    durationMs: integer("duration_ms").notNull(),
    // Instante de término no relógio do servidor; só em `running`.
    endsAt: timestamp("ends_at", { withTimezone: true }),
    // Tempo restante; só em `paused`.
    remainingMs: integer("remaining_ms"),
    // Contador de sessões de foco concluídas (pomodoro).
    completedFocus: integer("completed_focus").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.kind] })],
);

// Conexão OAuth do Spotify (SPEC-39): uma linha por usuário mesmo quando desconectado,
// preservando `generation` (barreira contra callbacks/refreshes atrasados) e `rateLimitedUntil`.
export const spotifyConnections = pgTable("spotify_connections", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  generation: integer("generation").notNull().default(1),
  accessTokenEnc: text("access_token_enc"),
  refreshTokenEnc: text("refresh_token_enc"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  scope: text("scope"),
  rateLimitedUntil: timestamp("rate_limited_until", { withTimezone: true }),
  connectedAt: timestamp("connected_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Estados OAuth pendentes do Spotify (SPEC-39): `stateHash` é SHA-256 do `state` aleatório,
// consumido atomicamente com `userId` e `sessionId` (uso único).
export const spotifyOauthStates = pgTable(
  "spotify_oauth_states",
  {
    stateHash: text("state_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sessionId: text("session_id").notNull(),
    origin: text("origin").notNull(),
    expectedGeneration: integer("expected_generation").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("spotify_oauth_states_userId_idx").on(table.userId)],
);

export const userRelations = relations(user, ({ many, one }) => ({
  sessions: many(session),
  accounts: many(account),
  preferences: one(userPreferences),
}));

export const userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(user, {
    fields: [userPreferences.userId],
    references: [user.id],
  }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));
