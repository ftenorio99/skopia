import type { AccentChoice, Identity, Theme } from "@/lib/preferences/options";

type IdentityThumbnailProps = {
  identity: Identity;
  theme: Theme;
  accentChoice: AccentChoice;
};

const DISPLAY_CLASS =
  "font-v2-display tabular-nums leading-none [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)]";

// Miniatura estática de uma identidade do Cabine v2 no seletor de /settings (SPEC-64). Decorativa:
// o nome e a descrição ficam no rádio. Declara a própria identidade com o tema e a cor de ação do
// formulário (ainda não salvos), para a prévia acompanhar a escolha. Conteúdo fixo, sem relógio
// vivo nem animação.
export function IdentityThumbnail({ identity, theme, accentChoice }: IdentityThumbnailProps) {
  return (
    <div
      aria-hidden="true"
      data-testid="identity-thumbnail"
      data-identity={identity}
      data-accent-choice={accentChoice}
      className={`${theme} flex flex-col gap-1 overflow-hidden rounded-v2-control bg-v2-backdrop p-2 text-v2-foreground`}
    >
      <p className="truncate text-[0.625rem] leading-tight">
        <span className="font-semibold">skopia</span>
        <span className="text-v2-muted"> · Hoje</span>
      </p>
      <p
        data-testid="identity-thumbnail-clock"
        className={`${DISPLAY_CLASS} text-[clamp(1.125rem,6vw,2rem)]`}
      >
        10:46
      </p>
      <p className="truncate text-[0.625rem] leading-tight text-v2-muted">Seg., 7 de dez.</p>
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-v2-control bg-v2-surface px-1.5 py-1 text-[0.625rem] leading-tight">
        <span className={DISPLAY_CLASS}>23°</span>
        <span className="rounded-full bg-v2-accent px-1.5 text-v2-on-accent">Em foco</span>
      </div>
      <div className="flex items-center justify-center gap-1 pt-0.5">
        <span className="h-1 w-1 rounded-full bg-v2-muted" />
        <span className="h-1 w-3 rounded-full bg-v2-accent" />
        <span className="h-1 w-1 rounded-full bg-v2-muted" />
      </div>
    </div>
  );
}
