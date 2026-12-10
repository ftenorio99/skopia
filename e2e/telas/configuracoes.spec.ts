import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "../db";

// Dados típicos do estado `padrao`, sem identidade nem cor: Personal Cockpit e "Cor da
// identidade" marcados (SPEC-64).
const TYPICAL: StoredPreferences = {
  weatherLocation: {
    name: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  },
  nightMode: { enabled: true, start: "22:00", end: "06:00" },
  clocks: [
    { timeZone: "America/New_York", label: "Nova York" },
    { timeZone: "Europe/London", label: null },
  ],
  pomodoroDurations: { focus: 50, shortBreak: 10, longBreak: 30 },
  productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  attentionRepos: ["ftenorio99/skopia", "ftenorio99/kairo", "ftenorio99/fabrica"],
};

// Espera as três miniaturas com a fonte display carregada antes da captura.
async function expectSelector(page: Page, identity: string) {
  await expect(page.locator(`input[name="identity"][value="${identity}"]`)).toBeChecked();
  await expect(page.getByTestId("identity-thumbnail")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
}

async function shot(page: Page, testInfo: TestInfo, screen: string, state: string) {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("configuracoes padrao", async ({ page }, testInfo) => {
  await setPreferences(TYPICAL);
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: class FakeNotification {
        static permission: NotificationPermission = "granted";
        static async requestPermission() {
          return "granted" as NotificationPermission;
        }
      },
    });
  });
  await page.goto("/settings");
  await expect(
    page.getByRole("group", { name: "Relógios (outros fusos)" }).getByLabel("Fuso horário"),
  ).toHaveCount(2);
  await expect(
    page.getByRole("group", { name: "Local do clima" }).getByLabel("Nome do local"),
  ).toHaveValue("Brasília");
  const night = page.getByRole("group", { name: "Modo noturno" });
  await expect(night.getByRole("checkbox", { name: "Ativar modo noturno" })).toBeChecked();
  await expect(night.getByLabel("Início")).toHaveValue("22:00");
  await expect(night.getByLabel("Fim")).toHaveValue("06:00");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByLabel("Foco")).toHaveValue("50");
  await expect(productivity.getByLabel("Pausa curta")).toHaveValue("10");
  await expect(productivity.getByLabel("Pausa longa")).toHaveValue("30");
  await expectSelector(page, "cockpit");
  await expect(page.getByRole("radio", { name: "Cor da identidade" })).toBeChecked();
  await shot(page, testInfo, "configuracoes", "padrao");
});

const VARIANTS: [string, StoredPreferences, string][] = [
  ["precision", { identity: "precision" }, "precision"],
  ["ambient", { identity: "ambient" }, "ambient"],
  ["tema-claro", { theme: "light" }, "cockpit"],
];
for (const [state, preferences, identity] of VARIANTS) {
  test(`configuracoes ${state}`, async ({ page }, testInfo) => {
    await setPreferences({ ...TYPICAL, ...preferences });
    await page.goto("/settings");
    await expectSelector(page, identity);
    await shot(page, testInfo, "configuracoes", state);
  });
}

test("configuracoes previa", async ({ page }, testInfo) => {
  await setPreferences(TYPICAL);
  await page.goto("/settings");
  await page.getByTestId("identity-option-ambient").click();
  await page.getByRole("radio", { name: "Claro" }).check();
  await page.getByRole("radio", { name: "Azul" }).check();
  await expectSelector(page, "ambient");
  await expect(page.getByTestId("identity-thumbnail").first()).toHaveAttribute(
    "data-accent-choice",
    "blue",
  );
  await shot(page, testInfo, "configuracoes", "previa");
});

test("configuracoes vazio", async ({ page }, testInfo) => {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Adicionar relógio" })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Local do clima" }).getByLabel("Nome do local"),
  ).toHaveValue("");
  const night = page.getByRole("group", { name: "Modo noturno" });
  await expect(night.getByRole("checkbox", { name: "Ativar modo noturno" })).not.toBeChecked();
  await expect(night.getByLabel("Início")).toHaveValue("22:00");
  await expect(night.getByLabel("Fim")).toHaveValue("06:00");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByLabel("Foco")).toHaveValue("25");
  await expect(productivity.getByLabel("Pausa curta")).toHaveValue("5");
  await expect(productivity.getByLabel("Pausa longa")).toHaveValue("15");
  await shot(page, testInfo, "configuracoes", "vazio");
});

test("configuracoes indisponivel", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Notification", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: undefined });
  });
  await page.goto("/settings");
  const productivity = page.getByRole("group", { name: "Produtividade" });
  await expect(productivity.getByText("Vibração indisponível neste navegador.")).toBeVisible();
  await expect(productivity.getByText("Notificações indisponíveis neste navegador")).toBeVisible();
  await shot(page, testInfo, "configuracoes", "indisponivel");
});

test("configuracoes central-de-atencao-erro", async ({ page }, testInfo) => {
  await setPreferences(TYPICAL);
  await page.goto("/settings");
  const field = page
    .getByRole("group", { name: "Central de Atenção" })
    .getByLabel("Repositórios (um por linha, dono/nome)");
  await field.fill("ftenorio99/skopia\nftenorio99/kairo\nsó-o-dono");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }),
  ).toBeVisible();
  await expectSelector(page, "cockpit");
  await shot(page, testInfo, "configuracoes", "central-de-atencao-erro");
});
