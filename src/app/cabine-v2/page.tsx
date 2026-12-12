import type { Metadata } from "next";

import { requireSession } from "@/lib/auth/session";
import { COLOR_TOKENS, EXPLICIT_ACCENTS, PALETTES, type ColorToken } from "@/lib/cabine-v2/tokens";
import { getCurrentPreferences } from "@/lib/preferences/current";
import {
  IDENTITIES,
  IDENTITY_ACCENT,
  THEMES,
  type AccentChoice,
  type Identity,
  type Theme,
} from "@/lib/preferences/options";

import { ComponentsSample } from "./components-sample";

export const metadata: Metadata = {
  title: "Cabine v2 · amostra · skopia",
};

const DISPLAY_CLASS =
  "font-v2-display tabular-nums leading-none [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)]";

const SURFACES = ["canvas", "surface", "surface-raised", "control"] as const;

// Valor exibido de cada token: o da paleta, com o acento trocado pela cor explícita se houver.
function tokenValue(
  identity: Identity,
  theme: Theme,
  accentChoice: AccentChoice,
  name: ColorToken,
) {
  if (accentChoice !== IDENTITY_ACCENT && (name === "accent" || name === "on-accent")) {
    return EXPLICIT_ACCENTS[theme][accentChoice][name];
  }
  return PALETTES[identity][theme][name];
}

function Sample({
  identity,
  label,
  theme,
  themeLabel,
  accentChoice,
}: {
  identity: Identity;
  label: string;
  theme: Theme;
  themeLabel: string;
  accentChoice: AccentChoice;
}) {
  const headingId = `amostra-${identity}-${theme}`;
  return (
    <section
      aria-labelledby={headingId}
      data-identity={identity}
      data-accent-choice={accentChoice}
      data-testid="cabine-v2-sample"
      className={`${theme} flex min-w-0 flex-col gap-4 rounded-v2-card border border-v2-border bg-v2-canvas p-4 text-v2-foreground`}
    >
      <h2 id={headingId} className="text-base font-semibold">
        {label} · {themeLabel}
      </h2>

      <div aria-label="Escada de superfícies" className="grid grid-cols-4 gap-2">
        {SURFACES.map((name) => (
          <div
            key={name}
            className="flex min-h-14 min-w-0 items-end rounded-v2-control border border-v2-border p-1.5 text-xs text-v2-muted"
            style={{ background: `var(--v2-${name})` }}
          >
            {name}
          </div>
        ))}
      </div>

      <div aria-label="Tipografia" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <p data-testid="display-clock" className={`${DISPLAY_CLASS} text-6xl`}>
            10:46
          </p>
          <p className={`${DISPLAY_CLASS} text-4xl`}>23°</p>
          <p className={`${DISPLAY_CLASS} text-4xl`}>25:00</p>
        </div>
        <p className="text-base font-semibold">Título de seção</p>
        <p data-testid="body-text" className="text-sm">
          Ação, coração, pão, maçã, você, à vista, pinguim, açaí — 0123456789
        </p>
        <p className="text-xs tracking-[0.08em] text-v2-muted uppercase">Rótulo em maiúsculas</p>
        <p className="font-mono text-sm tabular-nums">12:30 · 18° · 3/4</p>
      </div>

      <ul aria-label="Tokens de cor" className="grid grid-cols-2 gap-2">
        {COLOR_TOKENS.map((name) => (
          <li key={name} className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="size-6 shrink-0 rounded-full border border-v2-border"
              style={{ background: `var(--v2-${name})` }}
            />
            <span className="flex min-w-0 flex-col">
              <span className="text-xs font-semibold">--v2-{name}</span>
              <span className="font-mono text-xs break-all text-v2-muted">
                {tokenValue(identity, theme, accentChoice, name)}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div aria-label="Estados" className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="min-h-11 rounded-v2-control bg-v2-accent px-4 text-sm font-semibold text-v2-on-accent"
        >
          Iniciar
        </button>
        <span className="text-sm font-semibold text-v2-accent">Em foco</span>
        <span className="text-sm text-v2-danger">Falha ao atualizar</span>
        <button
          type="button"
          className="min-h-11 rounded-v2-control bg-v2-control px-4 text-sm focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus"
        >
          Exemplo de foco
        </button>
      </div>

      <ComponentsSample />
    </section>
  );
}

// Amostra do Cabine v2 (SPEC-63): as seis paletas lado a lado, para a aprovação estética. Sem
// link na navegação; protegida pelo src/proxy.ts como qualquer rota. Cada amostra declara a
// própria identidade, o tema e a escolha de acento do usuário.
export default async function CabineV2Page() {
  await requireSession();
  const { accentChoice } = await getCurrentPreferences();

  return (
    <main className="min-h-dvh bg-v2-canvas pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-v2-foreground">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 pt-4">
        <h1 className="text-2xl font-semibold">Cabine v2 · amostra</h1>
        <p className="text-sm text-v2-muted">
          Referência das identidades visuais e dos componentes compartilhados da Cabine v3
          (src/components/ui/).
        </p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {THEMES.map((theme) =>
            IDENTITIES.map((identity) => (
              <Sample
                key={`${identity.code}-${theme.code}`}
                identity={identity.code}
                label={identity.label}
                theme={theme.code}
                themeLabel={theme.label}
                accentChoice={accentChoice}
              />
            )),
          )}
        </div>
      </div>
    </main>
  );
}
