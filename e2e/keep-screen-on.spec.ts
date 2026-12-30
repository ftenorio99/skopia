import { expect, test, type Browser, type Page } from "@playwright/test";

import { IDENTITIES } from "@/lib/preferences/options";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { E2E_USER } from "./test-user";

// "Manter tela acesa" (#161), com uma Screen Wake Lock API falsa: o navegador de teste não tem uma
// tela que apague. Que ela fica mesmo acesa, só o teste no aparelho mostra (CA9).

const BASE_URL = "http://127.0.0.1:3100";
const UNSUPPORTED = "Este navegador não permite manter a tela acesa.";

declare global {
  interface Window {
    wakeLocks: { type: string; released: boolean }[];
  }
}

async function fakeWakeLock(page: Page) {
  await page.addInitScript(() => {
    window.wakeLocks = [];
    Object.defineProperty(Navigator.prototype, "wakeLock", {
      configurable: true,
      value: {
        async request(type: string) {
          const lock = Object.assign(new EventTarget(), {
            type,
            released: false,
            async release() {
              lock.released = true;
              lock.dispatchEvent(new Event("release"));
            },
          });
          window.wakeLocks.push(lock);
          return lock;
        },
      },
    });
  });
}

const locks = (page: Page) =>
  page.evaluate(() => window.wakeLocks.map(({ type, released }) => ({ type, released })));
const option = (page: Page) => page.getByRole("checkbox", { name: "Manter tela acesa" });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(E2E_USER.email);
  await page.getByLabel("Senha").fill(E2E_USER.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL("/");
}

// Outro aparelho: armazenamento e sessão próprios.
async function newDevice(browser: Browser) {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
    baseURL: BASE_URL,
  });
  const page = await context.newPage();
  await fakeWakeLock(page);
  return { context, page };
}

test.beforeEach(clearPreferences);

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("ligar vale na hora, sem Salvar, e a trava segue os painéis (CA1, CA2, CA5, CA7)", async ({
  page,
}) => {
  await fakeWakeLock(page);
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  await page.goto("/settings");
  await expect(option(page)).not.toBeChecked();
  await expect(page.getByText(UNSUPPORTED)).toHaveCount(0);
  await page.getByText("Manter tela acesa", { exact: true }).click();
  await expect(option(page)).toBeChecked();
  await page.reload();
  await expect(option(page)).toBeChecked();
  expect(await locks(page)).toEqual([]);

  // Pelo link, sem recarregar: as travas falsas da mesma página continuam à vista.
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect.poll(() => locks(page)).toEqual([{ type: "screen", released: false }]);
  await page.getByRole("link", { name: "Configurações", exact: true }).click();
  await expect.poll(() => locks(page)).toEqual([{ type: "screen", released: true }]);

  await option(page).press("Space");
  await expect(option(page)).not.toBeChecked();
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  expect(await locks(page)).toEqual([]);
});

test("a escolha é do aparelho e continua depois de sair e entrar (CA1b)", async ({ browser }) => {
  const first = await newDevice(browser);
  const second = await newDevice(browser);
  await login(first.page);
  await login(second.page);
  await first.page.goto("/settings");
  await option(first.page).check();
  await second.page.goto("/settings");
  await expect(option(second.page)).not.toBeChecked();

  await first.page.getByRole("button", { name: "Sair" }).click();
  await expect(first.page).toHaveURL(/\/login/);
  await login(first.page);
  await expect.poll(() => locks(first.page)).toEqual([{ type: "screen", released: false }]);
  await first.context.close();
  await second.context.close();
});

test("aberto no horário noturno, não pede a trava; no fim, pede (CA6)", async ({ page }) => {
  await setPreferences({ nightMode: { enabled: true, start: "22:00", end: "06:00" } });
  await fakeWakeLock(page);
  await page.addInitScript(() => localStorage.setItem("skopia:keep-screen-on", "1"));
  await page.clock.install({ time: new Date(2026, 0, 15, 22, 30) });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Modo noturno" })).toBeVisible();
  expect(await locks(page)).toEqual([]);
  await page.clock.fastForward(27_000_000);
  await expect(page.getByRole("region", { name: "Modo noturno" })).toHaveCount(0);
  await expect.poll(() => locks(page)).toEqual([{ type: "screen", released: false }]);
});

test("sem a API, os painéis abrem e a caixa fica desabilitada (CA7)", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, "wakeLock");
    localStorage.setItem("skopia:keep-screen-on", "1");
  });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  await page.goto("/settings");
  await expect(option(page)).toBeDisabled();
  await expect(page.getByText(UNSUPPORTED)).toBeVisible();
  expect(errors).toEqual([]);
});

for (const { code } of IDENTITIES) {
  test(`o cartão cabe e o alvo tem 44 px na ${code} (CA8)`, async ({ page }) => {
    await setPreferences({ identity: code });
    await fakeWakeLock(page);
    await page.goto("/settings");
    const card = page.getByRole("group", { name: "Neste aparelho" });
    const target = card.locator("label");
    await option(page).check();
    await page.evaluate(() => document.fonts.ready);
    for (const viewport of [
      { width: 667, height: 375 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      const box = await target.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(
        await card.evaluate(
          (element) =>
            element.scrollWidth <= element.clientWidth + 1 &&
            document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
}
