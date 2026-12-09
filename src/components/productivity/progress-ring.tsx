"use client";

import { useId } from "react";

// Raio do círculo no viewBox 100 × 100. O comprimento dos traços usa `pathLength`, então o
// arco depende só da fração, qualquer que seja o tamanho do anel.
const RADIUS = 44;

// Ponta do arco (o ponto do `ambient`), no círculo já girado para começar no topo.
function arcEnd(fraction: number): { x: number; y: number } {
  const angle = 2 * Math.PI * fraction;
  return { x: 50 + RADIUS * Math.cos(angle), y: 50 + RADIUS * Math.sin(angle) };
}

// Anel de progresso da produtividade (SPEC-68): a trilha inteira em --v2-border e o arco do
// tempo que falta em --v2-accent, do topo no sentido horário. Decorativo: o contador carrega a
// informação. Sem transição: o arco muda em degraus, junto com o número.
// No `precision`, a trilha e o arco são recortados em 60 segmentos pela máscara.
export function ProgressRing({ fraction }: { fraction: number }) {
  const maskId = `${useId()}-segments`;
  const end = arcEnd(fraction);
  return (
    <svg
      aria-hidden="true"
      data-testid="productivity-ring"
      viewBox="0 0 100 100"
      className="absolute inset-0 size-full -rotate-90 overflow-visible"
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
          <circle
            data-testid="productivity-segments"
            cx="50"
            cy="50"
            r={RADIUS}
            pathLength={60}
            fill="none"
            stroke="white"
            strokeWidth={8}
            className="precision:[stroke-dasharray:0.8_0.2]"
          />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <circle
          data-testid="productivity-track"
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          className="stroke-v2-border stroke-[3] ambient:stroke-[2.2] cockpit:stroke-[3.6]"
        />
        {fraction > 0 && (
          <circle
            data-testid="productivity-arc"
            data-fraction={fraction.toFixed(4)}
            cx="50"
            cy="50"
            r={RADIUS}
            pathLength={100}
            fill="none"
            strokeDasharray={`${fraction * 100} 100`}
            className="stroke-v2-accent stroke-[3] [stroke-linecap:round] precision:[stroke-linecap:butt] ambient:stroke-[2.2] cockpit:stroke-[3.6]"
          />
        )}
      </g>
      {fraction > 0 && fraction < 1 && (
        <circle
          data-testid="productivity-knob"
          cx={end.x}
          cy={end.y}
          r={2.6}
          className="hidden fill-v2-accent ambient:inline"
        />
      )}
    </svg>
  );
}
