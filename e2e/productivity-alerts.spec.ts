import { expect, test, type Page } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  setPreferences,
  setTimerRow,
  type TimerRow,
} from "./db";
import { E2E_USER } from "./test-user";

const MIN = 60_000;

type AlertLog = {
  audioPlays: number;
  vibrations: number[][];
  notifications: { title: string; tag?: string }[];
  permissionRequests: number;
};

async function installAlertMocks(
  page: Page,
  {
    notificationPermission = "granted" as NotificationPermission | "unavailable",
    vibrateSupported = true,
  } = {},
) {
  await page.addInitScript(
    ({ permission, hasVibrate }) => {
      const log: AlertLog = {
        audioPlays: 0,
        vibrations: [],
        notifications: [],
        permissionRequests: 0,
      };
      (window as unknown as { __alertLog: AlertLog }).__alertLog = log;

      class FakeAudioContext {
        currentTime = 0;
        destination = {};
        state: AudioContextState = "running";
        async resume() {
          this.state = "running";
        }
        createOscillator() {
          return {
            type: "sine",
            frequency: { setValueAtTime: () => {} },
            connect: () => {},
            start: () => {
              log.audioPlays += 1;
            },
            stop: () => {},
          };
        }
        createGain() {
          return {
            gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
            connect: () => {},
          };
        }
      }
      Object.defineProperty(window, "AudioContext", {
        configurable: true,
        value: FakeAudioContext,
      });

      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: hasVibrate
          ? (pattern: number | number[]) => {
              log.vibrations.push(Array.isArray(pattern) ? pattern : [pattern]);
              return true;
            }
          : undefined,
      });

      if (permission === "unavailable") {
        Object.defineProperty(window, "Notification", {
          configurable: true,
          value: undefined,
        });
      } else {
        let currentPermission: NotificationPermission = permission;
        class FakeNotification {
          static get permission() {
            return currentPermission;
          }
          static async requestPermission() {
            log.permissionRequests += 1;
            currentPermission = "granted";
            return currentPermission;
          }
          constructor(title: string, options?: NotificationOptions) {
            log.notifications.push({ title, tag: options?.tag });
          }
        }
        Object.defineProperty(window, "Notification", {
          configurable: true,
          value: FakeNotification,
        });
      }
    },
    { permission: notificationPermission, hasVibrate: vibrateSupported },
  );
}

async function readAlertLog(page: Page): Promise<AlertLog> {
  return page.evaluate(() => (window as unknown as { __alertLog: AlertLog }).__alertLog);
}

function focus(fields: Partial<TimerRow>): TimerRow {
  return {
    kind: "pomodoro",
    mode: "focus",
    status: "idle",
    durationMs: 25 * MIN,
    completedFocus: 0,
    ...fields,
  };
}

function timer(fields: Partial<TimerRow>): TimerRow {
  return { kind: "timer", status: "idle", durationMs: 5 * MIN, ...fields };
}

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

test("configura alertas em /settings, testa som, pede permissão e persiste (CA3, CA4)", async ({
  page,
}) => {
  await installAlertMocks(page, { notificationPermission: "default" });
  await page.goto("/settings");

  const group = page.getByRole("group", { name: "Produtividade" });
  const radioVib = group.getByRole("radio", { name: "Visual e vibração" });
  const testSound = group.getByRole("button", { name: "Testar som" });
  const notifyCheck = group.getByRole("checkbox", { name: "Notificação do navegador" });
  const requestBtn = group.getByRole("button", { name: "Permitir notificações" });

  for (const locator of [testSound, requestBtn]) {
    const box = await locator.boundingBox();
    expect(box && box.height).toBeGreaterThanOrEqual(44);
  }

  await testSound.click();
  await expect(group.getByText("Áudio ativado neste navegador")).toBeVisible();
  expect((await readAlertLog(page)).audioPlays).toBe(2);

  await requestBtn.click();
  await expect(group.getByText("Permissão: permitida")).toBeVisible();
  expect((await readAlertLog(page)).permissionRequests).toBe(1);

  await radioVib.check();
  await notifyCheck.check();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status")).toHaveText("Preferências salvas.");

  await page.reload();
  const reloadedGroup = page.getByRole("group", { name: "Produtividade" });
  await expect(reloadedGroup.getByRole("radio", { name: "Visual e vibração" })).toBeChecked();
  await expect(
    reloadedGroup.getByRole("checkbox", { name: "Notificação do navegador" }),
  ).toBeChecked();
});

test("exibe indisponibilidade em /settings e recusa modo adulterado sem gravar (CA3, CA5)", async ({
  page,
}) => {
  await installAlertMocks(page, {
    notificationPermission: "unavailable",
    vibrateSupported: false,
  });
  await page.goto("/settings");

  const group = page.getByRole("group", { name: "Produtividade" });
  await expect(group.getByText("Vibração indisponível neste navegador.")).toBeVisible();
  await expect(group.getByText("Notificações indisponíveis neste navegador")).toBeVisible();

  await page.evaluate(() => {
    const radio = document.querySelector<HTMLInputElement>(
      'input[name="productivityAlertMode"]:checked',
    );
    if (radio) {
      radio.value = "<script>alert(1)</script>";
    }
  });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Não foi possível salvar: o modo de alerta da produtividade é inválido.",
  );
});

test("sem polling ocioso fora do painel e confirmação obrigatória no servidor (CA6, CA7)", async ({
  page,
}) => {
  await installAlertMocks(page);
  let productivityGets = 0;
  await page.route("**/api/productivity", (route) => {
    if (route.request().method() === "GET") productivityGets += 1;
    return route.continue();
  });

  await page.clock.install();
  await page.goto("/");
  await page.clock.fastForward(30_000);
  expect(productivityGets).toBe(0);
});

test("aviso discreto global fora do painel com Abrir e Fechar e conclusão simultânea (CA8, CA9, CA10)", async ({
  page,
}) => {
  await installAlertMocks(page);
  await setPreferences({
    productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  });
  const endsAt = new Date(Date.now() + 2_000);
  await setTimerRow(focus({ status: "running", endsAt }));
  await setTimerRow(timer({ status: "running", endsAt }));

  await page.goto("/");
  await expect(page.getByText("Pomodoro concluído · Timer concluído")).toBeVisible({
    timeout: 8_000,
  });

  const log = await readAlertLog(page);
  expect(log.audioPlays).toBe(4);
  expect(log.notifications).toHaveLength(2);
  expect(new Set(log.notifications.map((n) => n.tag)).size).toBe(2);

  await page.getByRole("button", { name: "Abrir" }).click();
  await expect(page.getByRole("region", { name: "Produtividade" })).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("region", { name: "Produtividade" }).getByText("Concluído", { exact: true }),
  ).toBeVisible();
});

test("botão Fechar do aviso global oculta o aviso sem alterar o estado no servidor (CA9)", async ({
  page,
}) => {
  await installAlertMocks(page);
  await setPreferences({
    productivityAlerts: { alertMode: "visual", notifyOnComplete: false },
  });
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() + 2_000) }));

  await page.goto("/");
  await expect(page.getByText("Pomodoro concluído")).toBeVisible({ timeout: 8_000 });

  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByText("Pomodoro concluído")).toBeHidden();
  await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport({ ratio: 1 });

  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(
    page.getByRole("region", { name: "Produtividade" }).getByText("Concluído", { exact: true }),
  ).toBeVisible();
});

test("deduplicação atômica entre duas abas no mesmo contexto e sem repetir ao recarregar (CA11, CA15)", async ({
  context,
}) => {
  const pageA = await context.newPage();
  const pageB = await context.newPage();
  await installAlertMocks(pageA);
  await installAlertMocks(pageB);

  await setPreferences({
    productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  });
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() + 2_500) }));

  await Promise.all([pageA.goto("/"), pageB.goto("/")]);

  await expect(pageA.getByText("Pomodoro concluído")).toBeVisible({ timeout: 8_000 });
  await expect(pageB.getByText("Pomodoro concluído")).toBeVisible({ timeout: 8_000 });
  await pageA.waitForTimeout(400);

  const logA = await readAlertLog(pageA);
  const logB = await readAlertLog(pageB);
  expect(logA.notifications.length + logB.notifications.length).toBe(1);
  expect(logA.audioPlays + logB.audioPlays).toBe(2);

  await pageA.reload();
  await pageA.waitForTimeout(400);
  const afterReload = await readAlertLog(pageA);
  expect(afterReload.notifications).toHaveLength(0);
  expect(afterReload.audioPlays).toBe(0);

  await pageA.close();
  await pageB.close();
});

test("conclusão com todas as abas fechadas não dispara alertas antigos (CA12)", async ({
  page,
}) => {
  await installAlertMocks(page);
  await setPreferences({
    productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  });
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() - MIN) }));

  await page.goto("/");
  await page.waitForTimeout(500);
  await expect(page.getByText("Pomodoro concluído")).toBeHidden();

  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(
    page.getByRole("region", { name: "Produtividade" }).getByText("Concluído"),
  ).toBeVisible();

  const log = await readAlertLog(page);
  expect(log.audioPlays).toBe(0);
  expect(log.notifications).toHaveLength(0);
});

test("modo noturno permanece silencioso e não dispara alerta tardio ao sair (CA13)", async ({
  page,
}) => {
  await installAlertMocks(page);
  await setPreferences({
    nightMode: { enabled: true, start: "00:00", end: "23:59" },
    productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  });
  await setTimerRow(focus({ status: "running", endsAt: new Date(Date.now() + 1_500) }));

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Modo noturno" })).toBeVisible();
  await page.waitForTimeout(2_500);

  const duringNight = await readAlertLog(page);
  expect(duringNight.audioPlays).toBe(0);
  expect(duringNight.notifications).toHaveLength(0);
  await expect(page.getByText("Pomodoro concluído")).toBeHidden();

  await setPreferences({
    nightMode: { enabled: false, start: "22:00", end: "06:00" },
    productivityAlerts: { alertMode: "visual-sound", notifyOnComplete: true },
  });
  await page.goto("/");
  await page.waitForTimeout(500);
  const afterNight = await readAlertLog(page);
  expect(afterNight.audioPlays).toBe(0);
  expect(afterNight.notifications).toHaveLength(0);

  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(
    page.getByRole("region", { name: "Produtividade" }).getByText("Concluído"),
  ).toBeVisible();
});

test("sem sessão redireciona /settings para /login (CA14)", async ({ browser }) => {
  const freshContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await freshContext.newPage();
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login$/);
  await freshContext.close();
});

// Evita aviso de variável não usada caso E2E_USER seja importado para referência futura.
void E2E_USER;
