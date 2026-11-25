import { requireSession } from "@/lib/auth/session";
import { resolvePanels } from "@/lib/panels/resolve-panels";

import { PanelDeck } from "./panel-deck";
import { defaultPanelConfig, panelRegistry } from "./panels";
import { SignOutButton } from "./sign-out-button";

// Página inicial: o carrossel de painéis (SPEC-7). O "Sair" fica no canto superior direito,
// fora do trilho, até ir para as configurações (#10).
export default async function Home() {
  const session = await requireSession();
  const { panels, initialIndex } = resolvePanels(panelRegistry, defaultPanelConfig);
  return (
    <main className="relative h-dvh w-dvw overflow-hidden">
      <h1 className="sr-only">skopia</h1>
      <PanelDeck userId={session.user.id} panels={panels} initialIndex={initialIndex} />
      <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] z-20">
        <SignOutButton />
      </div>
    </main>
  );
}
