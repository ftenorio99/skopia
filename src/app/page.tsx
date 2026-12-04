import { requireSession } from "@/lib/auth/session";
import { resolvePanels } from "@/lib/panels/resolve-panels";
import { getCurrentPreferences } from "@/lib/preferences/current";
import { readProductivity } from "@/lib/productivity/store";
import { readWindyEmbedUrl } from "@/lib/windy/config";

import { PanelDeck } from "./panel-deck";
import { buildPanelRegistry } from "./panels";

// Página inicial: o carrossel de painéis (SPEC-7), na ordem, com os ocultos e o painel inicial
// das preferências (SPEC-10), e a camada do modo noturno (SPEC-25).
export default async function Home() {
  const session = await requireSession();
  const [preferences, initialProductivity] = await Promise.all([
    getCurrentPreferences(),
    readProductivity(session.user.id),
  ]);
  const windyEmbedUrl = readWindyEmbedUrl();
  const { panels, initialIndex } = resolvePanels(
    buildPanelRegistry(preferences.clocks, preferences.weatherLocation, windyEmbedUrl),
    preferences.panels,
  );
  return (
    <main className="relative h-dvh w-dvw overflow-hidden">
      <h1 className="sr-only">skopia</h1>
      <PanelDeck
        userId={session.user.id}
        panels={panels}
        initialIndex={initialIndex}
        nightMode={preferences.nightMode}
        weatherLocation={preferences.weatherLocation}
        productivityAlerts={preferences.productivityAlerts}
        initialProductivity={initialProductivity}
      />
    </main>
  );
}
