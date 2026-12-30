import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  ATTENTION_REPOS,
  MAXIMUM_REPOS,
  attentionPanel as panel,
  maximumAttention,
  openAttention,
  typicalAttention,
} from "./attention";
import { clearPreferences, closeDb, setPreferences } from "./db";
import { repository, resetGitHub, setGitHubState } from "./github";

// Painel Central de Atenção no Cabine v2 (SPEC-86): registro, composição sem rolagem nas 4
// viewports × 3 identidades, resumo, filtros, links, estados, avisos e acessibilidade.

test.use({ timezoneId: "America/Sao_Paulo" });

type Rect = { x: number; y: number; width: number; height: number };

const IDENTITIES = [
  "precision",
  "ambient",
  "cockpit",
  "relay",
  "station",
  "groove",
  "dock",
  "eva",
  "scifi",
  "cosmic",
  "glass",
  "neobrutal",
  "sketch",
  "sketch-board",
] as const;
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const REFRESH_MS = 2 * 60_000;

const filter = (page: Page, name: string) =>
  panel(page)
    .getByRole("group", { name: "Filtros da Central de Atenção" })
    .getByRole("button", { name: new RegExp(`^${name}`) });
const items = (page: Page) => panel(page).getByTestId("attention-list").getByRole("link");
const itemNames = (page: Page) =>
  items(page).evaluateAll((links) => links.map((link) => link.getAttribute("aria-label")));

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

// Todo controle com 44 × 44 px (itens com 48 px de altura), inteiro dentro do painel e sem
// sobreposição entre si, com os controles do shell ou com os avisos da barra.
async function expectControls(page: Page, label: string) {
  const region = await boxOf(panel(page), `${label}: painel`);
  const controls = panel(page).locator("button:visible, a:visible");
  const shell = page.locator(
    'button[aria-label^="Ir para o painel"]:visible, a[aria-label="Configurações"]:visible, button[aria-label="Painel anterior"]:visible, button[aria-label="Próximo painel"]:visible',
  );
  const others: Rect[] = [];
  for (let index = 0; index < (await shell.count()); index++) {
    others.push(await boxOf(shell.nth(index), "shell"));
  }
  const notices = panel(page).locator('[role="alert"], [role="note"], [role="status"]');
  for (let index = 0; index < (await notices.count()); index++) {
    const notice = notices.nth(index);
    others.push(await boxOf(notice, "aviso"));
    expect(
      await notice.evaluate((element) => {
        const style = getComputedStyle(element);
        return element.scrollWidth <= element.clientWidth || style.textOverflow === "ellipsis";
      }),
      `${label}: o aviso não vaza`,
    ).toBe(true);
  }
  const boxes: Rect[] = [];
  for (let index = 0; index < (await controls.count()); index++) {
    const control = controls.nth(index);
    const name = `${label}: ${(await control.getAttribute("aria-label")) ?? (await control.textContent())}`;
    const box = await boxOf(control, name);
    const isItem = (await control.getAttribute("target")) === "_blank";
    expect(box.width, `${name} largura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.height, `${name} altura`).toBeGreaterThanOrEqual((isItem ? 48 : 44) - 0.01);
    expect(box.x, `${name} dentro`).toBeGreaterThanOrEqual(region.x - 0.5);
    expect(box.y, `${name} dentro`).toBeGreaterThanOrEqual(region.y - 0.5);
    expect(box.x + box.width, `${name} dentro`).toBeLessThanOrEqual(region.x + region.width + 0.5);
    expect(box.y + box.height, `${name} dentro`).toBeLessThanOrEqual(
      region.y + region.height + 0.5,
    );
    for (const other of [...boxes, ...others]) {
      expect(intersects(box, other), `${name} sobreposto`).toBe(false);
    }
    boxes.push(box);
  }
}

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

test.beforeEach(async () => {
  await clearPreferences();
  await resetGitHub();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetGitHub();
  await closeDb();
});

test("entra no fim para quem tinha ordem salva e pode ser o painel inicial (CA1)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  await setPreferences({
    attentionRepos: ATTENTION_REPOS,
    panels: { order: ["tasks", "today", "agenda"], hidden: [], initial: "attention" },
  });
  await page.goto("/");
  const dots = page.getByRole("button", { name: /^Ir para o painel/ });
  await expect(dots.last()).toHaveAccessibleName("Ir para o painel Atenção");
  await expect(page.locator('[aria-label="8 de 8: Atenção"]')).toBeInViewport({ ratio: 1 });

  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Atenção visível" }).uncheck();
  await page.getByRole("radio", { name: "Hoje inicial" }).check();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Ir para o painel Atenção" })).toHaveCount(0);
});

for (const identity of IDENTITIES) {
  test.describe(`identidade ${identity}`, () => {
    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}×${viewport.height}`;

      test(`composição, alvos e sem rolagem em ${size} (CA10)`, async ({ page }) => {
        await setPreferences({ identity, attentionRepos: ATTENTION_REPOS });
        await setGitHubState(typicalAttention());
        await page.setViewportSize(viewport);
        await openAttention(page);
        await expect(items(page)).toHaveCount(4);

        const summary = await boxOf(panel(page).getByTestId("attention-summary"), "resumo");
        const filters = await boxOf(
          panel(page).getByRole("group", { name: "Filtros da Central de Atenção" }),
          "filtros",
        );
        const list = await boxOf(panel(page).getByRole("list"), "lista");
        const footer = await boxOf(panel(page).getByTestId("attention-footer"), "barra");
        expect(summary.y + summary.height).toBeLessThanOrEqual(filters.y + 0.5);
        expect(list.y + list.height).toBeLessThanOrEqual(footer.y + 0.5);
        if (viewport.width > viewport.height) {
          for (const side of [summary, filters]) {
            expect(side.x + side.width).toBeLessThanOrEqual(list.x + 0.5);
          }
        } else {
          expect(filters.y + filters.height).toBeLessThanOrEqual(list.y + 0.5);
          const tops = await Promise.all(
            ["Atenção", "Em andamento", "Concluído"].map(
              async (name) => (await boxOf(filter(page, name), name)).y,
            ),
          );
          expect(new Set(tops).size).toBe(1);
        }
        await expectNoScroll(page, `${identity} ${size} padrão`);
        await expectControls(page, `${identity} ${size} padrão`);
      });

      test(`pior caso sem rolagem nem colisão em ${size} (CA10)`, async ({ page }) => {
        await setPreferences({ identity, attentionRepos: MAXIMUM_REPOS });
        const state = maximumAttention();
        const skopia = state.repos!["fernando/skopia"] as Record<string, unknown>;
        // Lista cortada e um repositório sem acesso, para a barra com todos os avisos.
        state.repos!["fernando/skopia"] = {
          ...skopia,
          openIssues: { ...(skopia.openIssues as object), totalCount: 500 },
        };
        await setGitHubState(state);
        await page.setViewportSize(viewport);
        await openAttention(page);
        await expect(items(page)).toHaveCount(4);
        await expect(panel(page).getByTestId("attention-total")).toHaveText("99+");
        await expect(panel(page).getByText("1 de 32")).toBeVisible();
        await expect(panel(page).getByText(/^Lista cortada em/)).toBeVisible();
        const title = items(page).first().locator("[title]").first();
        expect(await title.evaluate((element) => getComputedStyle(element).textOverflow)).toBe(
          "ellipsis",
        );
        await expectNoScroll(page, `${identity} ${size} máximo`);
        await expectControls(page, `${identity} ${size} máximo`);
      });
    }
  });
}

test("resumo, filtros, paginação e links (CA2, CA3, CA4)", async ({ page }) => {
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState(typicalAttention());
  await openAttention(page);

  const summary = panel(page).getByRole("group", { name: "Precisa de você" });
  await expect(summary.getByTestId("attention-total")).toHaveText("7");
  await expect(summary.locator("p")).toHaveText([
    /^7\s+pedem você$/,
    /^1\s+Escalonadas$/,
    /^1\s+Ação externa$/,
    /^1\s+CI falhou$/,
    /^1\s+Specs para aprovar$/,
    /^1\s+Aguardando info$/,
    /^2\s+PRs para revisar$/,
  ]);
  const escalatedCount = summary.getByTestId("attention-count-escalated").locator(".font-mono");
  expect(await escalatedCount.evaluate((element) => getComputedStyle(element).color)).toBe(
    await tokenColor(escalatedCount, "--v2-danger"),
  );
  const reviewCount = summary.getByTestId("attention-count-ready_for_review").locator(".font-mono");
  expect(await reviewCount.evaluate((element) => getComputedStyle(element).color)).toBe(
    await tokenColor(reviewCount, "--v2-accent"),
  );

  await expect(filter(page, "Atenção")).toHaveText(/Atenção\s+7/);
  await expect(filter(page, "Em andamento")).toHaveText(/Em andamento\s+2/);
  await expect(filter(page, "Concluído")).toHaveText(/Concluído\s+2/);
  await expect(filter(page, "Atenção")).toHaveAttribute("aria-pressed", "true");

  // Ordem do retrato: categoria, depois o mais recente.
  await expect
    .poll(() => itemNames(page))
    .toEqual([
      "Escalonada: Deploy do Cabine v2 travou na migração, skopia #101",
      "Ação externa: Criar o token fine-grained no GitHub, skopia #102",
      "CI falhou: feat: adiciona a rota /api/attention, skopia #89",
      "Spec para aprovar: Painel Central de Atenção, skopia #86",
    ]);
  const first = items(page).first();
  await expect(first).toHaveAttribute("href", "https://github.com/fernando/skopia/issues/101");
  await expect(first).toHaveAttribute("target", "_blank");
  await expect(first).toHaveAttribute("rel", "noopener noreferrer");
  await expect(first).toContainText("há 2 h");

  await panel(page).getByRole("button", { name: "Próxima página" }).click();
  await expect(panel(page).getByText("2 de 2")).toBeVisible();
  await expect
    .poll(() => itemNames(page))
    .toEqual([
      "Aguardando info: Qual fuso usar no relógio do Hoje?, skopia #90",
      "PR para revisar: Cliente GraphQL do GitHub, skopia #84",
      "PR para revisar: Corrige o login com passkey, kairo #12",
    ]);

  await filter(page, "Em andamento").click();
  await expect(filter(page, "Em andamento")).toHaveAttribute("aria-pressed", "true");
  await expect(filter(page, "Em andamento")).toBeFocused();
  await expect(items(page)).toHaveCount(2);
  await filter(page, "Concluído").click();
  await expect
    .poll(() => itemNames(page))
    .toEqual([
      "Mergeado: docs: registra os números das issues, skopia #87",
      "Mergeado: Atualiza o Node para a 26, kairo #11",
    ]);
  await filter(page, "Atenção").click();
  await expect(panel(page).getByText("1 de 2")).toBeVisible();
});

test("árvore de acessibilidade igual nas três identidades e foco visível (CA9)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity, attentionRepos: ATTENTION_REPOS });
    await openAttention(page);
    await expect(items(page)).toHaveCount(4);
    snapshots.push(
      (await panel(page).ariaSnapshot()).replace(/Atualizado (agora|há \d+ min)/, "Atualizado"),
    );

    for (const target of [filter(page, "Em andamento"), items(page).first()]) {
      await target.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(target).toBeFocused();
      const outline = await target.evaluate((element) => {
        const style = getComputedStyle(element);
        return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
      });
      expect(outline.style, `${identity}: foco`).not.toBe("none");
      expect(outline.width).toBeGreaterThanOrEqual(3);
    }
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});

test("sem repositórios: mensagem e link para as Configurações, sem números (CA6)", async ({
  page,
}) => {
  await openAttention(page);
  await expect(
    panel(page).getByText("Escolha os repositórios que a Central acompanha."),
  ).toBeVisible();
  await expect(panel(page).getByTestId("attention-total")).toHaveCount(0);
  await panel(page).getByRole("link", { name: "Abrir Configurações" }).click();
  await expect(page).toHaveURL("/settings#central-de-atencao");
  await expect(page.getByLabel("Repositórios (um por linha, dono/nome)")).toBeVisible();
});

test("token recusado: a mensagem no lugar da lista (CA6)", async ({ page }) => {
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState({ status: 401 });
  await openAttention(page);
  await expect(
    panel(page).getByText("O GitHub recusou o token de leitura. Troque o token no servidor."),
  ).toBeVisible();
  await expect(panel(page).getByRole("status")).toHaveText("Sem autorização");
});

test("nada pede você: vazio estruturado (CA6)", async ({ page }) => {
  await setPreferences({ attentionRepos: ["fernando/kairo"] });
  await setGitHubState({ repos: { "fernando/kairo": repository("fernando/kairo") } });
  await openAttention(page);
  await expect(panel(page).getByText("Nada pede você agora.")).toBeVisible();
  await expect(panel(page).getByTestId("attention-total")).toHaveText("0");
});

test("repositório sem acesso: aviso com os nomes e os outros itens (CA7)", async ({ page }) => {
  await setPreferences({ attentionRepos: [...ATTENTION_REPOS, "fernando/privado"] });
  await setGitHubState({
    ...typicalAttention(),
    repos: { ...typicalAttention().repos, "fernando/privado": "forbidden" },
  });
  await openAttention(page);
  await expect(
    panel(page).getByRole("note", { name: "1 repositório sem acesso: fernando/privado" }),
  ).toHaveText("1 repositório sem acesso");
  await expect(items(page)).toHaveCount(4);
});

test("erro com cache mantém a lista, desatualizada (CA8)", async ({ page }) => {
  await page.clock.install();
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState(typicalAttention());
  await openAttention(page);
  await expect(items(page)).toHaveCount(4);
  await setGitHubState({ status: 502 });
  await page.clock.fastForward(REFRESH_MS);
  await expect(panel(page).getByRole("alert")).toHaveText("O GitHub não respondeu.");
  await expect(panel(page).getByRole("status")).toHaveText("Erro ao atualizar");
  await expect(items(page)).toHaveCount(4);
  await expectNoScroll(page, "erro com cache");
  await expectControls(page, "erro com cache");
});

// Por último: a espera do limite fica guardada no processo do servidor.
test("limite do GitHub mostra a hora em que volta (CA8)", async ({ page }) => {
  await setPreferences({ attentionRepos: ATTENTION_REPOS });
  await setGitHubState({ retryAfter: 1 });
  await openAttention(page);
  await expect(panel(page).getByRole("alert")).toHaveText(
    /^Limite do GitHub atingido\. Volta às \d{2}:\d{2}\.$/,
  );
  await expect(panel(page).getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
  await page.waitForTimeout(1_100);
});
