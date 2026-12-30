import type { Metadata } from "next";
import Link from "next/link";

import { SpotifySettingsSection } from "@/components/spotify/spotify-settings-section";
import { requireSession } from "@/lib/auth/session";
import { V2_GHOST_LINK_CLASS } from "@/lib/cabine-v2/classes";
import { resolvePanels } from "@/lib/panels/resolve-panels";
import { getCurrentPreferences } from "@/lib/preferences/current";
import { getSpotifyConfig } from "@/lib/spotify/config";
import { readSpotifyConnection } from "@/lib/spotify/store";

import { panelRegistry } from "../panels";
import { SignOutButton } from "../sign-out-button";
import { savePreferences } from "./actions";
import { DeviceSection } from "./device-section";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = {
  title: "Configurações · skopia",
};

// Tela de configurações (SPEC-10), no Cabine v2 desde a SPEC-64. Não é painel: rola na vertical.
// Um campo com valor inválido chega aqui já com o padrão, e salvar grava valores válidos. As
// fontes display das três identidades entram só aqui e em /cabine-v2, para as miniaturas.
export default async function SettingsPage() {
  const session = await requireSession();
  const [preferences, spotifyConnection] = await Promise.all([
    getCurrentPreferences(),
    readSpotifyConnection(session.user.id),
  ]);
  const spotifyConfigured = getSpotifyConfig() !== null;
  const spotifyConnected = Boolean(spotifyConnection?.accessTokenEnc);

  // Todos os painéis do registro na ordem salva, inclusive os ocultos, para poder reexibi-los.
  const { panels: ordered } = resolvePanels(panelRegistry, { ...preferences.panels, hidden: [] });
  const hidden = new Set(preferences.panels.hidden);
  const panels = ordered.map(({ id, title }) => ({ id, title, visible: !hidden.has(id) }));
  const initial = panels.some((panel) => panel.id === preferences.panels.initial)
    ? preferences.panels.initial
    : (panels.find((panel) => panel.visible) ?? panels[0]).id;

  return (
    <main className="min-h-dvh bg-v2-canvas text-v2-foreground pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <Link href="/" className={V2_GHOST_LINK_CLASS}>
        Voltar
      </Link>
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 pt-4">
        <h1 className="text-2xl font-semibold">Configurações</h1>
        <SettingsForm
          identity={preferences.identity}
          theme={preferences.theme}
          accent={preferences.accentChoice}
          panels={panels}
          initial={initial}
          clocks={preferences.clocks}
          weatherLocation={preferences.weatherLocation}
          nightMode={preferences.nightMode}
          pomodoroDurations={preferences.pomodoroDurations}
          productivityAlerts={preferences.productivityAlerts}
          attentionRepos={preferences.attentionRepos}
          action={savePreferences}
        />
        <DeviceSection />
        <SpotifySettingsSection
          configured={spotifyConfigured}
          initialConnected={spotifyConnected}
        />
        <div className="border-t border-v2-border pt-4">
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
