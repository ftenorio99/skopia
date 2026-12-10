import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import {
  kairoCalls,
  kairoList,
  kairoTask,
  resetKairo,
  setKairoState,
  type KairoState,
} from "./kairo";

// Painel Tarefas no Cabine v2 (SPEC-70): composição, contagem de pendências, alvos de 44 px,
// rolagem e colisão nos piores casos, filtro ativo, urgência, conclusão em dois toques, estado
// vazio, expressão por identidade, falhas, texto malicioso e movimento, nas 3 identidades × 4
// viewports.

test.use({ timezoneId: "America/Sao_Paulo" });

type Rect = { x: number; y: number; width: number; height: number };

const NOW = new Date("2026-11-26T12:00:00-03:00");
const INTERVAL_MS = 60_000;
const IDENTITIES = ["precision", "ambient", "cockpit"] as const;
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const DISPLAY = {
  precision: "JetBrains Mono",
  ambient: "Geist",
  cockpit: "Newsreader",
} as const;
const LONG_TITLE = "Revisar o contrato de prestação de serviços ".repeat(6).slice(0, 200);
const PERMISSION_MESSAGE = "O token do kairo não tem a permissão “leitura e conclusão”.";

// 2 atrasadas, 2 de hoje, 3 futuras, 2 sem data e 5 concluídas, em duas listas.
const TYPICAL: KairoState = {
  lists: [kairoList("home", "Casa"), kairoList("work", "Trabalho")],
  tasks: [
    kairoTask("a1", {
      title: "Pagar o boleto",
      dueDate: "2026-11-20",
      dueTime: "09:00",
      listId: "home",
    }),
    kairoTask("a2", { title: "Enviar o relatório", dueDate: "2026-11-25", listId: "work" }),
    kairoTask("h1", {
      title: "Ligar para o banco",
      dueDate: "2026-11-26",
      dueTime: "14:00",
      listId: "work",
    }),
    kairoTask("h2", { title: "Comprar ingredientes", dueDate: "2026-11-26", listId: "home" }),
    kairoTask("f1", { title: "Renovar o seguro", dueDate: "2026-11-28" }),
    kairoTask("f2", { title: "Revisar o orçamento", dueDate: "2026-12-05", listId: "home" }),
    kairoTask("f3", { title: "Planejar as férias", dueDate: "2027-01-05" }),
    kairoTask("s1", {
      title: "Trocar a lâmpada",
      listId: "home",
      createdAt: "2026-11-02T12:00:00Z",
    }),
    kairoTask("s2", { title: "Ler o livro", createdAt: "2026-11-03T12:00:00Z" }),
    ...Array.from({ length: 5 }, (_, index) =>
      kairoTask(`c${index}`, {
        title: `Concluída ${index + 1}`,
        completedAt: `2026-11-2${index}T12:00:00Z`,
      }),
    ),
  ],
};

// Pior caso: 9 abertas de título de 200 caracteres (3 páginas).
const MAXIMUM: KairoState = {
  lists: [kairoList("home", "Casa")],
  tasks: Array.from({ length: 9 }, (_, index) =>
    kairoTask(`m${index}`, {
      title: `${index} ${LONG_TITLE}`.slice(0, 200),
      dueDate: "2026-11-20",
      dueTime: "09:00",
      listId: "home",
      createdAt: new Date(Date.UTC(2026, 10, 1, 0, index)).toISOString(),
    }),
  ),
};

function panel(page: Page) {
  return page.locator('[aria-label="3 de 8: Tarefas"] > div');
}

const filter = (page: Page, name: string) =>
  panel(page)
    .getByRole("group", { name: "Filtros de tarefas" })
    .getByRole("button", { name: new RegExp(`^${name}`) });
const items = (page: Page) => panel(page).getByRole("listitem");
const completeButton = (item: Locator) =>
  item.getByRole("button", { name: /^(Concluir|Confirmar|Concluindo…)$/ });
const retry = (page: Page) => panel(page).getByRole("button", { name: "Tentar de novo" });

async function openTasks(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expect(page.locator('[aria-label="3 de 8: Tarefas"]')).toBeInViewport({ ratio: 1 });
  await expect(panel(page).getByRole("status")).not.toHaveText("Carregando…");
  await page.evaluate(() => document.fonts.ready);
}

async function boxOf(locator: Locator, label: string): Promise<Rect> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${label} sem caixa`);
  return box;
}

function intersects(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width - 0.5 &&
    b.x < a.x + a.width - 0.5 &&
    a.y < b.y + b.height - 0.5 &&
    b.y < a.y + a.height - 0.5
  );
}

async function expectNoScroll(page: Page, label: string) {
  const sizes = await panel(page).evaluate((element) => {
    const root = document.documentElement;
    return {
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      docScrollWidth: root.scrollWidth,
      docClientWidth: root.clientWidth,
      docScrollHeight: root.scrollHeight,
      docClientHeight: root.clientHeight,
    };
  });
  expect(sizes.scrollHeight, `${label}: rolagem interna`).toBeLessThanOrEqual(sizes.clientHeight);
  expect(sizes.scrollWidth, `${label}: rolagem horizontal interna`).toBeLessThanOrEqual(
    sizes.clientWidth,
  );
  expect(sizes.docScrollWidth, `${label}: rolagem horizontal`).toBeLessThanOrEqual(
    sizes.docClientWidth,
  );
  expect(sizes.docScrollHeight, `${label}: rolagem vertical`).toBeLessThanOrEqual(
    sizes.docClientHeight,
  );
}

// CA3 e CA4: todo controle visível com 44 × 44 px, inteiro dentro do painel, sem sobreposição
// entre si, com os controles do shell ou com as mensagens de falha.
async function expectControls(page: Page, label: string) {
  const region = await boxOf(panel(page), `${label}: painel`);
  const controls = panel(page).locator("button:visible, a:visible");
  const shell = page.locator(
    'button[aria-label^="Ir para o painel"]:visible, a[aria-label="Configurações"]:visible, button[aria-label="Painel anterior"]:visible, button[aria-label="Próximo painel"]:visible',
  );
  const shellBoxes: Rect[] = [];
  for (let index = 0; index < (await shell.count()); index++) {
    shellBoxes.push(await boxOf(shell.nth(index), "shell"));
  }
  const alerts = panel(page).getByRole("alert");
  const alertBoxes: Rect[] = [];
  for (let index = 0; index < (await alerts.count()); index++) {
    const alert = alerts.nth(index);
    alertBoxes.push(await boxOf(alert, "alerta"));
    expect(
      await alert.evaluate((element) => element.scrollWidth <= element.clientWidth),
      `${label}: o alerta não vaza`,
    ).toBe(true);
  }
  const boxes: Rect[] = [];
  for (let index = 0; index < (await controls.count()); index++) {
    const control = controls.nth(index);
    const name = `${label}: ${(await control.getAttribute("aria-label")) ?? (await control.textContent())}`;
    const box = await boxOf(control, name);
    expect(box.width, `${name} largura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.height, `${name} altura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.x, `${name} dentro`).toBeGreaterThanOrEqual(region.x - 0.5);
    expect(box.y, `${name} dentro`).toBeGreaterThanOrEqual(region.y - 0.5);
    expect(box.x + box.width, `${name} dentro`).toBeLessThanOrEqual(region.x + region.width + 0.5);
    expect(box.y + box.height, `${name} dentro`).toBeLessThanOrEqual(
      region.y + region.height + 0.5,
    );
    for (const other of [...boxes, ...shellBoxes, ...alertBoxes]) {
      expect(intersects(box, other), `${name} sobreposto`).toBe(false);
    }
    boxes.push(box);
  }
  for (const item of await items(page).all()) {
    expect((await boxOf(item, "item")).height, `${label}: item`).toBeGreaterThanOrEqual(48 - 0.01);
  }
}

// Cor computada de um token v2 no elemento (resolvida pelo navegador).
async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    element.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await closeDb();
});

for (const identity of IDENTITIES) {
  test.describe(`identidade ${identity}`, () => {
    test.beforeEach(async () => {
      await setPreferences({ identity });
    });

    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}×${viewport.height}`;

      test(`composição, alvos e sem rolagem em ${size} (CA1, CA3, CA4)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await setKairoState(TYPICAL);
        await openTasks(page);
        await expect(items(page)).toHaveCount(4);

        const summary = await boxOf(panel(page).getByTestId("tasks-summary"), "resumo");
        const filters = await boxOf(
          panel(page).getByRole("group", { name: "Filtros de tarefas" }),
          "filtros",
        );
        const link = await boxOf(
          panel(page).getByRole("link", { name: "Nova tarefa no kairo" }),
          "link",
        );
        const list = await boxOf(panel(page).getByRole("list"), "lista");
        const footer = await boxOf(panel(page).getByTestId("tasks-footer"), "barra de baixo");

        expect(summary.y + summary.height).toBeLessThanOrEqual(filters.y + 0.5);
        expect(filters.y + filters.height).toBeLessThanOrEqual(link.y + 0.5);
        expect(list.y + list.height).toBeLessThanOrEqual(footer.y + 0.5);
        if (viewport.width > viewport.height) {
          for (const side of [summary, filters, link]) {
            expect(side.x + side.width).toBeLessThanOrEqual(list.x + 0.5);
            expect(side.x + side.width).toBeLessThanOrEqual(footer.x + 0.5);
          }
        } else {
          expect(link.y + link.height).toBeLessThanOrEqual(list.y + 0.5);
          const tops = await Promise.all(
            ["Próximas", "Sem data", "Concluídas"].map(
              async (name) => (await boxOf(filter(page, name), name)).y,
            ),
          );
          expect(new Set(tops).size).toBe(1);
        }

        await expectNoScroll(page, `${identity} ${size} padrão`);
        await expectControls(page, `${identity} ${size} padrão`);
      });

      test(`piores casos sem rolagem nem colisão em ${size} (CA4)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await setKairoState({ ...MAXIMUM, completeStatus: 403 });
        await openTasks(page);
        await expect(items(page)).toHaveCount(4);
        await expect(panel(page).getByText("1 de 3")).toBeVisible();

        // (b) a mensagem de conclusão mais longa num item.
        const first = items(page).first();
        await completeButton(first).click();
        await completeButton(first).click();
        await expect(first.getByRole("alert")).toHaveText(PERMISSION_MESSAGE);
        await expectNoScroll(page, `${identity} ${size} falha de conclusão`);
        await expectControls(page, `${identity} ${size} falha de conclusão`);
        const title = first.locator("p").first();
        expect(await title.getAttribute("title")).toBe(`0 ${LONG_TITLE}`.slice(0, 200));
        expect(await title.evaluate((element) => getComputedStyle(element).textOverflow)).toBe(
          "ellipsis",
        );

        // (a) falha de leitura com cache e paginação (a mensagem de conclusão some no reload).
        await setKairoState(MAXIMUM);
        await openTasks(page);
        await expect(items(page)).toHaveCount(4);
        await setKairoState({ ...MAXIMUM, tasksStatus: 503 });
        await page.clock.fastForward(INTERVAL_MS);
        await expect(panel(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
        // O indicador mostra "Erro ao atualizar", mais longo que "Desatualizado".
        await expect(panel(page).getByRole("status")).toHaveText("Erro ao atualizar");
        await expect(retry(page)).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expectNoScroll(page, `${identity} ${size} falha com cache`);
        await expectControls(page, `${identity} ${size} falha com cache`);
      });
    }

    test("contagem, filtro ativo e urgência (CA2, CA5, CA6)", async ({ page }) => {
      await setKairoState(TYPICAL);
      await openTasks(page);

      const summary = panel(page).getByRole("group", { name: "Resumo das tarefas" });
      await expect(summary.locator("p")).toHaveText([
        /^9\s+pendentes$/,
        /^2\s+atrasadas$/,
        /^2\s+hoje$/,
        /^3\s+futuras$/,
        /^2\s+sem data$/,
      ]);
      await expect(filter(page, "Próximas")).toHaveText(/Próximas\s+7/);
      await expect(filter(page, "Sem data")).toHaveText(/Sem data\s+2/);
      await expect(filter(page, "Concluídas")).toHaveText(/Concluídas\s+5/);

      const count = panel(page).getByTestId("tasks-pending-count");
      const font = await count.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          family: style.fontFamily,
          numeric: style.fontVariantNumeric,
          size: parseFloat(style.fontSize),
        };
      });
      expect(font.family).toContain(DISPLAY[identity]);
      expect(font.numeric).toContain("tabular-nums");
      expect(font.size).toBeGreaterThanOrEqual(40);
      expect(font.size).toBeLessThanOrEqual(80);

      // CA5: o ativo é preenchido no acento; os outros não têm fundo.
      const active = filter(page, "Próximas");
      const style = (locator: Locator) =>
        locator.evaluate((element) => {
          const computed = getComputedStyle(element);
          return { background: computed.backgroundColor, color: computed.color };
        });
      expect(await style(active)).toEqual({
        background: await tokenColor(active, "--v2-accent"),
        color: await tokenColor(active, "--v2-on-accent"),
      });
      expect((await style(filter(page, "Sem data"))).background).toBe("rgba(0, 0, 0, 0)");
      await expect(active).toHaveAttribute("aria-pressed", "true");

      await filter(page, "Sem data").click();
      await expect(filter(page, "Sem data")).toHaveAttribute("aria-pressed", "true");
      await expect(filter(page, "Próximas")).toHaveAttribute("aria-pressed", "false");
      await expect(filter(page, "Sem data")).toBeFocused();
      await expect(items(page)).toHaveCount(2);
      await filter(page, "Próximas").click();

      // CA6: etiquetas de urgência e o texto do detalhe.
      const overdueTag = items(page).first().getByText("Atrasada", { exact: true });
      const tagStyle = (locator: Locator) =>
        locator.evaluate((element) => {
          const computed = getComputedStyle(element);
          return { color: computed.color, shadow: computed.boxShadow };
        });
      const overdue = await tagStyle(overdueTag);
      const danger = await tokenColor(overdueTag, "--v2-danger");
      expect(overdue.color).toBe(danger);
      expect(overdue.shadow).toContain(danger);
      expect(overdue.shadow).toContain("inset");
      expect(overdue.shadow).toContain("1px");
      await expect(items(page).first().locator("p").nth(1)).toHaveText(
        "Atrasada · 20/11 09:00 · Casa",
      );
      const todayItem = items(page).filter({ hasText: "Ligar para o banco" });
      const todayTag = todayItem.getByText("Hoje", { exact: true });
      const accent = await tokenColor(todayTag, "--v2-accent");
      expect((await tagStyle(todayTag)).color).toBe(accent);
      expect((await tagStyle(todayTag)).shadow).toContain(accent);
      await expect(todayItem.locator("p").nth(1)).toHaveText("Hoje · 14:00 · Trabalho");

      await filter(page, "Concluídas").click();
      const completed = items(page).first();
      await expect(completed.getByRole("button")).toHaveCount(0);
      expect(
        await completed
          .locator("p")
          .first()
          .evaluate((element) => getComputedStyle(element).textDecorationLine),
      ).toBe("line-through");
    });

    test("conclusão em dois toques, visível e segura (CA7)", async ({ page }) => {
      await setKairoState({ ...TYPICAL, completeStatus: 403 });
      await openTasks(page);
      const first = items(page).first();
      const button = completeButton(first);
      const background = () =>
        button.evaluate((element) => getComputedStyle(element).backgroundColor);

      await expect(button).toHaveText("Concluir");
      expect(await background()).toBe(await tokenColor(button, "--v2-control"));

      await button.click();
      await expect(button).toHaveText("Confirmar");
      expect(await background()).toBe(await tokenColor(button, "--v2-accent"));
      expect(await button.evaluate((element) => getComputedStyle(element).color)).toBe(
        await tokenColor(button, "--v2-on-accent"),
      );
      expect((await kairoCalls()).filter((call) => call.method === "POST")).toHaveLength(0);

      await page.clock.fastForward(4000);
      await expect(button).toHaveText("Concluir");
      expect(await background()).toBe(await tokenColor(button, "--v2-control"));

      await button.click();
      await button.click();
      const alert = first.getByRole("alert");
      await expect(alert).toHaveText(PERMISSION_MESSAGE);
      expect((await kairoCalls()).filter((call) => call.method === "POST")).toHaveLength(1);

      // A mensagem fica abaixo do título e do detalhe, dentro do item, sem cobrir o botão.
      const alertBox = await boxOf(alert, "alerta");
      const detailBox = await boxOf(first.locator("p").nth(1), "detalhe");
      const itemBox = await boxOf(first, "item");
      expect(alertBox.y).toBeGreaterThanOrEqual(detailBox.y + detailBox.height - 0.5);
      expect(alertBox.y + alertBox.height).toBeLessThanOrEqual(itemBox.y + itemBox.height + 0.5);
      expect(intersects(alertBox, await boxOf(button, "botão"))).toBe(false);
    });

    test("estado vazio estruturado (CA8)", async ({ page }) => {
      await setKairoState({ tasks: [] });
      await openTasks(page);
      await expect(
        panel(page).getByRole("group", { name: "Resumo das tarefas" }).locator("p").first(),
      ).toHaveText(/^0\s+pendentes$/);
      for (const [name, empty, hint] of [
        ["Próximas", "Nenhuma tarefa próxima.", "As tarefas com prazo aparecem aqui."],
        ["Sem data", "Nenhuma tarefa sem data.", "As tarefas sem prazo aparecem aqui."],
        ["Concluídas", "Nenhuma tarefa concluída.", "As tarefas concluídas aparecem aqui."],
      ]) {
        await filter(page, name).click();
        await expect(panel(page).getByText(empty)).toBeVisible();
        await expect(panel(page).getByText(hint)).toBeVisible();
        await expect(
          panel(page).getByTestId("tasks-list").locator('svg[aria-hidden="true"]'),
        ).toHaveCount(1);
      }
    });

    test("falhas, sessão e foco v2 (CA10)", async ({ page, context }) => {
      await setKairoState(TYPICAL);
      await openTasks(page);

      await setKairoState({ ...TYPICAL, tasksStatus: 503 });
      await page.clock.fastForward(INTERVAL_MS);
      await expect(panel(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
      const before = (await kairoCalls()).length;
      await setKairoState(TYPICAL);
      await retry(page).click();
      await expect(panel(page).getByRole("alert")).toHaveCount(0);
      // Uma busca nova (o handler lê as tarefas e as listas no kairo).
      expect((await kairoCalls()).length).toBeGreaterThan(before);

      await setKairoState({ ...TYPICAL, tasksStatus: 429 });
      await page.clock.fastForward(INTERVAL_MS);
      await expect(panel(page).getByRole("alert")).toHaveText("Limite do kairo atingido.");
      await expect(retry(page)).toHaveCount(0);

      // Foco pelo teclado: anel de 3 px no --v2-focus.
      const focusable = [
        filter(page, "Sem data"),
        completeButton(items(page).first()),
        panel(page).getByRole("link", { name: "Nova tarefa no kairo" }),
      ];
      for (const element of focusable) {
        await element.focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        const ring = await element.evaluate((node) => {
          const style = getComputedStyle(node);
          return { width: style.outlineWidth, color: style.outlineColor };
        });
        expect(ring.width).toBe("3px");
        expect(ring.color).toBe(await tokenColor(element, "--v2-focus"));
      }

      await setKairoState(TYPICAL);
      await context.clearCookies();
      await page.clock.fastForward(INTERVAL_MS);
      const login = panel(page).getByRole("link", { name: "Entrar" });
      await expect(panel(page).getByRole("alert")).toHaveText("Sessão encerrada.");
      await expect(login).toHaveAttribute("href", "/login");
      await expect(items(page)).toHaveCount(4);
    });

    test("texto malicioso aparece como texto (CA12)", async ({ page }) => {
      let dialogs = 0;
      page.on("dialog", async (dialog) => {
        dialogs++;
        await dialog.dismiss();
      });
      await setKairoState({
        lists: [kairoList("x", "<script>alert(1)</script>")],
        tasks: [
          kairoTask("x1", {
            title: "<img src=x onerror=alert(1)>",
            dueDate: "2026-11-26",
            listId: "x",
          }),
          kairoTask("x2", { title: "<script>alert(1)</script>", dueDate: "2026-11-27" }),
        ],
      });
      await openTasks(page);
      await expect(panel(page).getByText("<img src=x onerror=alert(1)>")).toBeVisible();
      await expect(
        panel(page).getByText("<script>alert(1)</script>", { exact: true }),
      ).toBeVisible();
      await expect(panel(page).locator("img, script")).toHaveCount(0);
      expect(dialogs).toBe(0);
    });

    test("nada se move, nem com o botão armado (CA14)", async ({ page }) => {
      await setKairoState(TYPICAL);
      await openTasks(page);
      await completeButton(items(page).first()).click();
      const moving = await panel(page).evaluate(
        (root) =>
          [root, ...root.querySelectorAll("*")]
            .map((element) => getComputedStyle(element))
            .filter(
              (style) =>
                style.animationName !== "none" ||
                style.transitionDuration.split(",").some((value) => parseFloat(value) !== 0),
            ).length,
      );
      expect(moving).toBe(0);
    });
  });
}

test("expressão por identidade e mesma árvore de acessibilidade (CA9)", async ({ page }) => {
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    await setKairoState(TYPICAL);
    await openTasks(page);

    const side = panel(page).getByTestId("tasks-side");
    const active = filter(page, "Próximas");
    const sideStyle = await side.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        border: style.borderTopWidth,
        radius: parseFloat(style.borderTopLeftRadius),
        background: style.backgroundColor,
      };
    });
    const activeStyle = await active.evaluate((element) => ({
      radius: parseFloat(getComputedStyle(element).borderTopLeftRadius),
      height: element.getBoundingClientRect().height,
    }));
    if (identity === "precision") {
      expect(sideStyle.border).toBe("1px");
      expect(sideStyle.background).toBe(await tokenColor(side, "--v2-surface"));
      const count = panel(page).getByTestId("tasks-pending-count");
      expect(await count.evaluate((element) => getComputedStyle(element).color)).toBe(
        await tokenColor(count, "--v2-accent"),
      );
      expect(activeStyle.radius).toBe(4);
    } else if (identity === "ambient") {
      expect(sideStyle.radius).toBe(24);
      expect(activeStyle.radius).toBeGreaterThanOrEqual(activeStyle.height / 2);
    } else {
      expect(sideStyle.radius).toBe(18);
      expect(activeStyle.radius).toBe(12);
    }
    snapshots.push(await panel(page).ariaSnapshot());
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});
