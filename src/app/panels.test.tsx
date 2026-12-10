import { describe, expect, it } from "vitest";

import { resolvePanels } from "@/lib/panels/resolve-panels";

import { buildPanelRegistry, panelIds } from "./panels";

describe("buildPanelRegistry", () => {
  it("inclui o painel windy (Mapa Windy) no registro e em panelIds", () => {
    const panels = buildPanelRegistry();
    expect(panelIds).toContain("windy");
    expect(panels.find((panel) => panel.id === "windy")?.title).toBe("Mapa Windy");
  });
});

describe("painel Atenção (SPEC-86)", () => {
  it("fica no fim do registro, com o título Atenção (CA1)", () => {
    const panels = buildPanelRegistry([], null, undefined, ["dono/repo"]);
    expect(panelIds.at(-1)).toBe("attention");
    expect(panels.at(-1)?.title).toBe("Atenção");
  });

  it("entra no fim e visível para quem já tinha uma ordem salva (CA1)", () => {
    const saved = {
      order: panelIds.filter((id) => id !== "attention").reverse(),
      hidden: ["agenda"],
      initial: "tasks",
    };
    const { panels } = resolvePanels(buildPanelRegistry(), saved);
    expect(panels.at(-1)?.id).toBe("attention");
    expect(panels.map((panel) => panel.id)).not.toContain("agenda");
  });
});
