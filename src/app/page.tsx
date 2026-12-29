import { E2EPanelFault, type E2EFaultMode } from "@/components/carousel/e2e-panel-fault";
import { requireSession } from "@/lib/auth/session";
import { resolvePanels } from "@/lib/panels/resolve-panels";
import { getCurrentPreferences } from "@/lib/preferences/current";
import { readProductivity } from "@/lib/productivity/store";
import { readWindyEmbedUrl } from "@/lib/windy/config";

import { PanelDeck } from "./panel-deck";
import { buildPanelRegistry } from "./panels";

// Página inicial: o carrossel de painéis (SPEC-7), na ordem, com os ocultos e o painel inicial
// das preferências (SPEC-10), e a camada do modo noturno (SPEC-25). O fundo é o canvas e o fundo
// atmosférico da identidade do Cabine v2 (SPEC-64).
export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ panel?: string; e2eFailPanel?: string; e2eFailMode?: string }>;
} = {}) {
  const session = await requireSession();
  const [preferences, initialProductivity, query] = await Promise.all([
    getCurrentPreferences(),
    readProductivity(session.user.id),
    searchParams ??
      Promise.resolve({} as { panel?: string; e2eFailPanel?: string; e2eFailMode?: string }),
  ]);
  const windyEmbedUrl = readWindyEmbedUrl();
  const { panels, initialIndex } = resolvePanels(
    buildPanelRegistry(
      preferences.clocks,
      preferences.weatherLocation,
      windyEmbedUrl,
      preferences.attentionRepos,
    ),
    preferences.panels,
  );
  const e2eFailPanel =
    process.env.E2E_TEST === "1" &&
    typeof query.e2eFailPanel === "string" &&
    query.e2eFailPanel.length > 0
      ? query.e2eFailPanel
      : null;
  const e2eFailMode: E2EFaultMode = query.e2eFailMode === "always" ? "always" : "once";
  const effectivePanels = e2eFailPanel
    ? panels.map((panel) =>
        panel.id === e2eFailPanel
          ? {
              ...panel,
              content: (
                <E2EPanelFault panelId={panel.id} mode={e2eFailMode}>
                  {panel.content}
                </E2EPanelFault>
              ),
            }
          : panel,
      )
    : panels;
  const requestedIndex =
    typeof query.panel === "string" ? effectivePanels.findIndex((p) => p.id === query.panel) : -1;
  const effectiveInitialIndex = requestedIndex >= 0 ? requestedIndex : initialIndex;
  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-v2-backdrop">
      <h1 className="sr-only">skopia</h1>
      <PanelDeck
        userId={session.user.id}
        panels={effectivePanels}
        initialIndex={effectiveInitialIndex}
        nightMode={preferences.nightMode}
        weatherLocation={preferences.weatherLocation}
        productivityAlerts={preferences.productivityAlerts}
        initialProductivity={initialProductivity}
        attentionRepos={preferences.attentionRepos}
        identity={preferences.identity}
        theme={preferences.theme}
      />
    </main>
  );
}
