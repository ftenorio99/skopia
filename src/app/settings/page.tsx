import type { Metadata } from "next";
import Link from "next/link";

import { requireSession } from "@/lib/auth/session";
import { resolvePanels } from "@/lib/panels/resolve-panels";
import { getCurrentPreferences } from "@/lib/preferences/current";

import { GHOST_LINK_CLASS } from "../ghost-link";
import { panelRegistry } from "../panels";
import { SignOutButton } from "../sign-out-button";
import { savePreferences } from "./actions";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = {
  title: "Configurações · skopia",
};

// Tela de configurações (SPEC-10). Não é painel: rola na vertical. Um campo com valor
// inválido chega aqui já com o padrão, e salvar grava valores válidos.
export default async function SettingsPage() {
  await requireSession();
  const preferences = await getCurrentPreferences();

  // Todos os painéis do registro na ordem salva, inclusive os ocultos, para poder reexibi-los.
  const { panels: ordered } = resolvePanels(panelRegistry, { ...preferences.panels, hidden: [] });
  const hidden = new Set(preferences.panels.hidden);
  const panels = ordered.map(({ id, title }) => ({ id, title, visible: !hidden.has(id) }));
  const initial = panels.some((panel) => panel.id === preferences.panels.initial)
    ? preferences.panels.initial
    : (panels.find((panel) => panel.visible) ?? panels[0]).id;

  return (
    <main className="min-h-dvh px-[max(1rem,env(safe-area-inset-left))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <Link href="/" className={GHOST_LINK_CLASS}>
        Voltar
      </Link>
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 pt-4">
        <h1 className="text-2xl font-semibold">Configurações</h1>
        <SettingsForm
          theme={preferences.theme}
          accent={preferences.accent}
          panels={panels}
          initial={initial}
          clocks={preferences.clocks}
          weatherLocation={preferences.weatherLocation}
          nightMode={preferences.nightMode}
          pomodoroDurations={preferences.pomodoroDurations}
          productivityAlerts={preferences.productivityAlerts}
          action={savePreferences}
        />
        <div className="border-t border-border pt-4">
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
