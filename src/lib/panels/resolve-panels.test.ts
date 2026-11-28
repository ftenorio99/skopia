import { describe, expect, it } from "vitest";

import { resolvePanels, type PanelConfig } from "./resolve-panels";

const registry = [{ id: "today" }, { id: "agenda" }, { id: "tasks" }];

function ids(config: PanelConfig) {
  const { panels, initialIndex } = resolvePanels(registry, config);
  return { ids: panels.map((panel) => panel.id), initialIndex };
}

describe("resolvePanels", () => {
  it("com a configuração padrão mantém a ordem do registro e abre no primeiro", () => {
    expect(ids({ order: ["today", "agenda", "tasks"], hidden: [], initial: "today" })).toEqual({
      ids: ["today", "agenda", "tasks"],
      initialIndex: 0,
    });
  });

  it("a ordem da configuração define a ordem dos painéis", () => {
    expect(ids({ order: ["tasks", "today", "agenda"], hidden: [], initial: "today" }).ids).toEqual([
      "tasks",
      "today",
      "agenda",
    ]);
  });

  it("ids que a ordem não cita vão para o fim, na ordem do registro", () => {
    expect(ids({ order: ["tasks"], hidden: [], initial: "tasks" }).ids).toEqual([
      "tasks",
      "today",
      "agenda",
    ]);
  });

  it("painéis ocultos saem da lista", () => {
    expect(ids({ order: [], hidden: ["agenda"], initial: "today" }).ids).toEqual([
      "today",
      "tasks",
    ]);
  });

  it("o painel inicial define o índice de abertura, contado entre os visíveis", () => {
    expect(ids({ order: [], hidden: ["today"], initial: "tasks" })).toEqual({
      ids: ["agenda", "tasks"],
      initialIndex: 1,
    });
  });

  it("painel inicial oculto ou inexistente abre no primeiro painel visível", () => {
    expect(ids({ order: [], hidden: ["agenda"], initial: "agenda" }).initialIndex).toBe(0);
    expect(ids({ order: [], hidden: [], initial: "nao-existe" }).initialIndex).toBe(0);
  });

  it("ignora ids desconhecidos ou repetidos em ordem e ocultos, sem erro", () => {
    expect(
      ids({
        order: ["tasks", "fantasma", "tasks", "today"],
        hidden: ["fantasma", "fantasma"],
        initial: "fantasma",
      }),
    ).toEqual({ ids: ["tasks", "today", "agenda"], initialIndex: 0 });
  });

  it("um painel novo no fim do registro aparece no fim para quem salvou a ordem sem ele (SPEC-37, CA11)", () => {
    const withProductivity = [...registry, { id: "weather" }, { id: "productivity" }];
    const saved = { order: ["tasks", "today", "agenda", "weather"], hidden: [], initial: "today" };
    const { panels, initialIndex } = resolvePanels(withProductivity, saved);
    expect(panels.map((panel) => panel.id)).toEqual([
      "tasks",
      "today",
      "agenda",
      "weather",
      "productivity",
    ]);
    expect(initialIndex).toBe(1);
    expect(
      resolvePanels(withProductivity, { ...saved, initial: "productivity" }).initialIndex,
    ).toBe(4);
  });

  it("com todos os painéis ocultos devolve a lista vazia e índice 0", () => {
    expect(ids({ order: [], hidden: ["today", "agenda", "tasks"], initial: "today" })).toEqual({
      ids: [],
      initialIndex: 0,
    });
  });
});
