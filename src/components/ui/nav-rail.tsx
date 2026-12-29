"use client";

import { PanelIcon, type PanelIconKey } from "@/components/cabine-v2/icons";
import { useKit } from "@/components/cabine-v2/kit";
import type { RailBadge, RailBadgeInfo } from "@/lib/cabine-v2/rail-badges";

export type NavRailItem = {
  id: string;
  title: string;
  icon: PanelIconKey;
  badge?: RailBadgeInfo;
};

type NavRailProps = {
  items: NavRailItem[];
  currentIndex: number;
  onSelect: (index: number) => void;
};

// Na estreita, barra inferior de 44 px acima da base segura; na larga (≥ 600 px), coluna de
// 56 px à esquerda, depois da área segura. Um só elemento no DOM, trocado de lugar por CSS.
const RAIL =
  "fixed inset-x-0 bottom-[env(safe-area-inset-bottom)] z-10 flex h-11 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-[600px]:inset-x-auto min-[600px]:top-0 min-[600px]:bottom-0 min-[600px]:left-[env(safe-area-inset-left)] min-[600px]:h-auto min-[600px]:w-14 min-[600px]:overflow-x-hidden min-[600px]:overflow-y-auto min-[600px]:pt-[env(safe-area-inset-top)] min-[600px]:pb-[env(safe-area-inset-bottom)]";

// `m-auto` centra a lista sem cortar o começo quando ela rola.
const LIST =
  "m-auto flex shrink-0 flex-row items-center px-2 min-[600px]:flex-col min-[600px]:px-0";

const ITEM =
  "relative flex size-11 shrink-0 items-center justify-center rounded-[12px] transition-colors duration-200 ease-out motion-reduce:transition-none motion-reduce:duration-0 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus precision:rounded-[4px] precision:border ambient:rounded-[16px]";

const CURRENT =
  "bg-v2-surface-raised text-v2-accent precision:border-v2-border relay:relay-key-pressed";
const OTHER =
  "text-v2-muted mouse:hover:text-v2-foreground precision:border-transparent relay:bg-v2-surface relay:relay-key";

// Barra de 3 × 20 px na borda esquerda do item atual (na barra inferior, 20 × 3 na base).
const CURRENT_BAR =
  "absolute bottom-0 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full bg-v2-accent min-[600px]:top-1/2 min-[600px]:bottom-auto min-[600px]:left-0 min-[600px]:h-5 min-[600px]:w-[3px] min-[600px]:translate-x-0 min-[600px]:-translate-y-1/2";

function Badge({ badge }: { badge: RailBadge }) {
  const common = { "aria-hidden": true, "data-testid": "rail-badge", "data-kind": badge.kind };
  switch (badge.kind) {
    case "count":
      return (
        <span
          {...common}
          className="absolute top-0 right-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-v2-danger px-1 text-[11px] leading-none font-bold text-v2-on-danger tabular-nums"
        >
          {badge.text}
        </span>
      );
    case "overdue":
      return (
        <svg
          {...common}
          viewBox="0 0 12 10"
          className="absolute top-1 right-1 h-[10px] w-3 fill-v2-danger"
        >
          <path d="M6 0l6 10H0z" />
        </svg>
      );
    case "soon":
      return (
        <span {...common} className="absolute top-1.5 right-1.5 size-2 rounded-full bg-v2-accent" />
      );
    case "progress": {
      // Anel de 2,5 px em volta do ícone com a fração que falta, começando no topo.
      const radius = 14;
      const length = 2 * Math.PI * radius;
      return (
        <svg
          {...common}
          data-fraction={badge.fraction.toFixed(3)}
          viewBox="0 0 32 32"
          className="pointer-events-none absolute inset-1.5 size-8 -rotate-90"
        >
          <circle
            cx="16"
            cy="16"
            r={radius}
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="stroke-v2-accent"
            strokeDasharray={`${length * badge.fraction} ${length}`}
          />
        </svg>
      );
    }
    case "playing":
      return (
        <span {...common} className="absolute right-1 bottom-1 flex h-2.5 items-end gap-px">
          <span className="h-1.5 w-0.5 rounded-full bg-v2-accent" />
          <span className="h-2.5 w-0.5 rounded-full bg-v2-accent" />
          <span className="h-2 w-0.5 rounded-full bg-v2-accent" />
        </span>
      );
  }
}

// Trilho da Cabine v3 (SPEC-93, docs/design.md "Cabine v3"): um item de 44 × 44 px por painel,
// com ícone, item atual marcado por forma (fundo, barra e `aria-current`) e selo opcional,
// decorativo, cujo estado se repete no nome acessível.
export function NavRail({ items, currentIndex, onSelect }: NavRailProps) {
  const kit = useKit();
  return (
    <nav aria-label="Navegação entre painéis" data-testid="nav-rail" className={RAIL}>
      <ul className={LIST}>
        {items.map((item, position) => {
          const current = position === currentIndex;
          const name = `Ir para o painel ${item.title}${item.badge ? `, ${item.badge.label}` : ""}`;
          return (
            <li key={item.id} className="flex">
              <button
                type="button"
                aria-label={name}
                aria-current={current ? "true" : undefined}
                data-panel={item.id}
                onClick={() => onSelect(position)}
                className={`${ITEM} ${current ? CURRENT : OTHER}`}
              >
                {current && (
                  <span aria-hidden="true" data-testid="rail-current-bar" className={CURRENT_BAR} />
                )}
                {current && kit?.RailFrame && <kit.RailFrame />}
                <PanelIcon icon={item.icon} />
                {item.badge && <Badge badge={item.badge.badge} />}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
