import { expect, test, type Page } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  createOtherUser,
  getIdentityRows,
  getPreferenceRows,
  getTimerRow,
  setPreferences,
  setTimerRow,
} from "./db";

// Seletor de identidades e "Cor da identidade" em /settings no Cabine v2 (SPEC-64).

const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

function identityRadio(page: Page, name: string) {
  return page.getByRole("radio", { name });
}

// O rádio fica visualmente oculto: escolhe-se tocando no cartão, como a pessoa faz.
async function chooseIdentity(page: Page, code: string) {
  await page.getByTestId(`identity-option-${code}`).click();
  await expect(page.locator(`input[name="identity"][value="${code}"]`)).toBeChecked();
}

function saved(page: Page) {
  return page.getByRole("status").filter({ hasText: "Preferências salvas." });
}

// Cor computada do --v2-accent no escopo de uma identidade, tema e escolha de acento.
async function scopedAccent(page: Page, identity: string, theme: string, choice: string) {
  return page.evaluate(
    ([id, th, ch]) => {
      const probe = document.createElement("span");
      probe.dataset.identity = id;
      probe.dataset.accentChoice = ch;
      probe.className = th;
      probe.style.backgroundColor = "var(--v2-accent)";
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    },
    [identity, theme, choice],
  );
}

async function htmlColor(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);
}

test("com identidade inválida no banco, Personal Cockpit vem marcada e o alerta aparece (CA18)", async ({
  page,
}) => {
  await setPreferences({ identity: "neon" });
  await page.goto("/settings");
  await expect(identityRadio(page, "Personal Cockpit")).toBeChecked();
  await expect(page.getByRole("alert").filter({ hasText: "Identidade visual" })).toContainText(
    "Personal Cockpit",
  );
});

test("as miniaturas usam a fonte display de cada identidade e seguem tema e cor sem gravar (CA19)", async ({
  page,
}) => {
  await setPreferences({ theme: "dark", accent: "green", identity: "cockpit" });
  await page.goto("/settings");
  const thumbnails = page.getByTestId("identity-thumbnail");
  await expect(thumbnails).toHaveCount(13);
  const families = await page
    .getByTestId("identity-thumbnail-clock")
    .evaluateAll((els) => els.map((el) => [el.textContent, getComputedStyle(el).fontFamily]));
  expect(families.map(([text]) => text)).toEqual(Array(13).fill("10:46"));
  expect(families[0][1]).toContain("JetBrains Mono");
  expect(families[1][1]).toContain("Geist");
  expect(families[2][1]).toContain("Newsreader");
  expect(families[3][1]).toContain("Geist Mono");
  expect(families[4][1]).toContain("Geist");
  expect(families[5][1]).toContain("Doto");
  expect(families[6][1]).toContain("JetBrains Mono");
  expect(families[7][1]).toContain("Share Tech Mono");
  expect(families[8][1]).toContain("IBM Plex Mono");
  expect(families[9][1]).toContain("Orbitron");
  expect(families[10][1]).toContain("Geist");
  expect(families[11][1]).toContain("DM Sans");
  expect(families[12][1]).toContain("Caveat");
  for (const thumb of await thumbnails.all()) {
    await expect(thumb).toHaveAttribute("aria-hidden", "true");
  }

  const before = await getPreferenceRows();
  await page.getByRole("radio", { name: "Claro" }).check();
  await page.getByRole("radio", { name: "Azul" }).check();
  const attributes = await thumbnails.evaluateAll((els) =>
    els.map((el) => [
      el.getAttribute("data-identity"),
      el.className.split(" ")[0],
      el.getAttribute("data-accent-choice"),
    ]),
  );
  expect(attributes).toEqual([
    ["precision", "light", "blue"],
    ["ambient", "light", "blue"],
    ["cockpit", "light", "blue"],
    ["relay", "light", "blue"],
    ["station", "light", "blue"],
    ["groove", "light", "blue"],
    ["dock", "light", "blue"],
    ["eva", "light", "blue"],
    ["scifi", "light", "blue"],
    ["cosmic", "light", "blue"],
    ["glass", "light", "blue"],
    ["neobrutal", "light", "blue"],
    ["sketch", "light", "blue"],
  ]);
  expect(await getPreferenceRows()).toEqual(before);
});

test("a opção marcada tem borda de 2 px no acento e a marca; o foco mostra o anel e as setas trocam (CA20)", async ({
  page,
}) => {
  await page.goto("/settings");
  const accent = await htmlColor(page, "--v2-accent");
  const focus = await htmlColor(page, "--v2-focus");
  const option = (code: string) => page.getByTestId(`identity-option-${code}`);
  const border = (code: string) =>
    option(code).evaluate((el) => {
      const style = getComputedStyle(el);
      return { width: style.borderTopWidth, color: style.borderTopColor };
    });
  expect(await border("cockpit")).toEqual({ width: "2px", color: accent });
  expect((await border("ambient")).width).toBe("1px");
  await expect(option("cockpit").getByTestId("identity-check").locator("svg")).toHaveCount(1);
  await expect(option("ambient").getByTestId("identity-check").locator("svg")).toHaveCount(0);

  // Tab a partir do "Voltar" chega ao grupo pela opção marcada.
  await page.getByRole("link", { name: "Voltar" }).focus();
  await page.keyboard.press("Tab");
  await expect(identityRadio(page, "Personal Cockpit")).toBeFocused();
  const ring = await option("cockpit").evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
  });
  expect(ring).toEqual({ style: "solid", width: "3px", color: focus });

  await page.keyboard.press("ArrowLeft");
  await expect(identityRadio(page, "Ambient Intelligence")).toBeChecked();
  expect(await border("ambient")).toEqual({ width: "2px", color: accent });
});

test("Cor da identidade vem primeiro e marcada, e a amostra segue a identidade marcada (CA21)", async ({
  page,
}) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Cor de ação" });
  expect(
    await group.getByRole("radio").evaluateAll((els) => els.map((el) => el.getAttribute("value"))),
  ).toEqual(["identity", "green", "blue", "amber", "violet", "cyan"]);
  await expect(page.getByRole("radio", { name: "Cor da identidade" })).toBeChecked();

  const swatch = page.getByTestId("accent-swatch-identity");
  const color = () => swatch.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await color()).toBe(await scopedAccent(page, "cockpit", "dark", "identity"));
  await chooseIdentity(page, "precision");
  await expect.poll(color).toBe(await scopedAccent(page, "precision", "dark", "identity"));
  expect(await color()).not.toBe(await scopedAccent(page, "cockpit", "dark", "identity"));

  await setPreferences({ accent: "green" });
  await page.reload();
  await expect(page.getByRole("radio", { name: "Verde" })).toBeChecked();
});

test("salvar Ambient com Cor da identidade grava e aplica ao <html> sem recarregar (CA24)", async ({
  page,
}) => {
  await page.goto("/settings");
  await chooseIdentity(page, "ambient");
  await page.getByRole("radio", { name: "Cor da identidade" }).check();
  await page.evaluate(() => Object.assign(window, { skopiaMarker: true }));
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(saved(page)).toBeVisible();

  await expect(page.locator("html")).toHaveAttribute("data-identity", "ambient");
  await expect(page.locator("html")).toHaveAttribute("data-accent-choice", "identity");
  expect(await page.evaluate(() => "skopiaMarker" in window)).toBe(true);
  const [row] = await getIdentityRows();
  expect(row).toMatchObject({ identity: "ambient", accent: "identity" });
  const mainColor = await page
    .getByRole("main")
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(mainColor).toBe(await htmlColor(page, "--v2-canvas"));
  expect(mainColor).toBe(
    await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.dataset.identity = "ambient";
      probe.className = "dark";
      probe.style.backgroundColor = "var(--v2-canvas)";
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    }),
  );
});

test("trocar só a identidade mantém a cor guardada (CA25)", async ({ page }) => {
  await setPreferences({ accent: "green" });
  await page.goto("/settings");
  await chooseIdentity(page, "precision");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(saved(page)).toBeVisible();
  const [row] = await getIdentityRows();
  expect(row).toMatchObject({ identity: "precision", accent: "green" });
  await expect(page.locator("html")).toHaveAttribute("data-accent-choice", "green");
});

test("trocar a identidade mantém a sessão e o pomodoro rodando, sem reiniciar (CA26)", async ({
  page,
}) => {
  await clearProductivity();
  const endsAt = new Date(Date.now() + 10 * 60_000);
  await setTimerRow({
    kind: "pomodoro",
    mode: "focus",
    status: "running",
    durationMs: 25 * 60_000,
    endsAt,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  const clock = page
    .getByRole("region", { name: "Produtividade" })
    .getByRole("tabpanel")
    .getByText(/^\d{2,3}:\d{2}$/);
  await expect(clock).toHaveText(/^(09|10):\d\d$/);
  const before = (await clock.textContent()) ?? "";

  await page.goto("/settings");
  await chooseIdentity(page, "precision");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(saved(page)).toBeVisible();
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(clock).toHaveText(/^(09|10):\d\d$/);
  expect(((await clock.textContent()) ?? "") <= before).toBe(true);

  const timer = await getTimerRow("pomodoro");
  expect(timer).toMatchObject({ status: "running", mode: "focus" });
  expect(timer?.endsAt?.getTime()).toBe(endsAt.getTime());
  await clearProductivity();
});

test("envio com identidade adulterada ou removida não grava e mostra o motivo como texto (CA27)", async ({
  page,
}) => {
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  const message = "Não foi possível salvar: a identidade visual escolhida é inválida.";
  await page.goto("/settings");
  await identityRadio(page, "Personal Cockpit").evaluate(
    (input: HTMLInputElement) => (input.value = "<script>alert(1)</script>"),
  );
  await page.getByRole("button", { name: "Salvar" }).click();
  const error = page.getByRole("alert").filter({ hasText: "Não foi possível salvar" });
  await expect(error).toHaveText(message);
  await expect(error.locator("script")).toHaveCount(0);

  await page.reload();
  await page
    .locator('input[name="identity"]')
    .evaluateAll((inputs) => inputs.forEach((input) => input.removeAttribute("name")));
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(error).toHaveText(message);

  expect(await getPreferenceRows()).toEqual([]);
  expect(dialogs).toEqual([]);
});

test("um userId de outro usuário no formulário é ignorado (CA28)", async ({ page }) => {
  const otherId = await createOtherUser();
  await page.goto("/settings");
  await chooseIdentity(page, "ambient");
  await page
    .locator("form", { has: page.getByRole("button", { name: "Salvar" }) })
    .evaluate((form, id) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "userId";
      input.value = id;
      form.append(input);
    }, otherId);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(saved(page)).toBeVisible();

  const rows = await getIdentityRows();
  expect(rows).toHaveLength(1);
  expect(rows[0].userId).not.toBe(otherId);
  expect(rows[0].identity).toBe("ambient");
  await clearProductivity();
});

test("sem sessão, /settings vai a /login e o envio com identidade não grava (CA29)", async ({
  browser,
  page,
}) => {
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const guest = await anonymous.newPage();
    await guest.goto("/settings");
    await expect(guest).toHaveURL(/\/login/);
  } finally {
    await anonymous.close();
  }

  await page.goto("/settings");
  await chooseIdentity(page, "precision");
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(saved(page)).toHaveCount(0);
  expect(await getPreferenceRows()).toEqual([]);
});

test("duplo clique em Salvar depois de trocar a identidade grava uma linha só (CA30)", async ({
  page,
}) => {
  await page.goto("/settings");
  await chooseIdentity(page, "precision");
  await page.getByRole("button", { name: "Salvar" }).dblclick();
  await expect(saved(page)).toBeVisible();
  const rows = await getIdentityRows();
  expect(rows).toHaveLength(1);
  expect(rows[0].identity).toBe("precision");
});

test("/settings não rola na horizontal e as treze miniaturas ficam em linhas de três, nas 4 viewports (CA31; CA6 da SPEC-101, da SPEC-103, da SPEC-122, da #130, da #138, da #140, da #154 e da #164)", async ({
  page,
}) => {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/settings");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
      `${viewport.width}x${viewport.height}`,
    ).toBe(true);
    const rects = await page.getByTestId("identity-thumbnail").evaluateAll((els) =>
      els.map((el) => ({
        rect: el.getBoundingClientRect().toJSON(),
        cut: el.scrollWidth > el.clientWidth,
      })),
    );
    expect(rects).toHaveLength(13);
    for (const row of [
      rects.slice(0, 3),
      rects.slice(3, 6),
      rects.slice(6, 9),
      rects.slice(9, 12),
    ]) {
      expect(Math.abs(row[0].rect.y - row[2].rect.y)).toBeLessThanOrEqual(1);
      expect(row[0].rect.x).toBeLessThan(row[1].rect.x);
      expect(row[1].rect.x).toBeLessThan(row[2].rect.x);
    }
    expect(rects[3].rect.y).toBeGreaterThan(rects[0].rect.y);
    expect(rects[6].rect.y).toBeGreaterThan(rects[3].rect.y);
    expect(rects[9].rect.y).toBeGreaterThan(rects[6].rect.y);
    expect(rects[12].rect.y).toBeGreaterThan(rects[9].rect.y);
    expect(rects.some((item) => item.cut)).toBe(false);
    // Nome e descrição cabem no cartão, sem vazar da borda.
    const overflowing = await page
      .locator('[data-testid^="identity-option-"]')
      .evaluateAll(
        (els) =>
          els.filter((el) =>
            [...el.querySelectorAll("span")].some(
              (span) => span.scrollWidth > span.clientWidth + 1,
            ),
          ).length,
      );
    expect(overflowing, `${viewport.width}x${viewport.height}`).toBe(0);
    for (const { rect, cut } of rects) {
      expect(cut).toBe(false);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
    }
  }
});
