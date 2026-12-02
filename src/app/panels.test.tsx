import { describe, expect, it } from "vitest";

import { buildPanelRegistry, panelIds } from "./panels";

describe("buildPanelRegistry", () => {
  it("inclui o painel windy (Mapa Windy) no registro e em panelIds", () => {
    const panels = buildPanelRegistry();
    expect(panelIds).toContain("windy");
    expect(panels.find((panel) => panel.id === "windy")?.title).toBe("Mapa Windy");
  });
});
