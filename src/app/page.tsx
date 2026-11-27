import Link from "next/link";

import { requireSession } from "@/lib/auth/session";
import { resolvePanels } from "@/lib/panels/resolve-panels";
import { getCurrentPreferences } from "@/lib/preferences/current";

import { GHOST_LINK_CLASS } from "./ghost-link";
import { PanelDeck } from "./panel-deck";
import { buildPanelRegistry } from "./panels";

// Página inicial: o carrossel de painéis (SPEC-7), na ordem, com os ocultos e o painel inicial
// das preferências (SPEC-10). "Configurações" fica no canto superior direito, fora do trilho.
export default async function Home() {
  const session = await requireSession();
  const preferences = await getCurrentPreferences();
  const { panels, initialIndex } = resolvePanels(
    buildPanelRegistry(preferences.clocks, preferences.weatherLocation),
    preferences.panels,
  );
  return (
    <main className="relative h-dvh w-dvw overflow-hidden">
      <h1 className="sr-only">skopia</h1>
      <PanelDeck userId={session.user.id} panels={panels} initialIndex={initialIndex} />
      <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] z-20">
        <Link href="/settings" className={GHOST_LINK_CLASS}>
          Configurações
        </Link>
      </div>
    </main>
  );
}
