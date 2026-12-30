// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/circular-progress-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; cores em variáveis; o brilho é um traço largo e translúcido, sem filtro de SVG;
// decorativo, sem o rótulo em inglês; o tamanho vem do lugar; o arco anda a cada segundo, sem transição.
"use client";

import { useId } from "react";

const SIZE = 250;
const THICKNESS = 10;
const GLOW = 18;
const RADIUS = (SIZE - GLOW) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

export function CircularProgress({ fraction }: { fraction: number }) {
  const gradient = useId();
  const filled = Math.min(1, Math.max(0, fraction));
  const arc = {
    cx: SIZE / 2,
    cy: SIZE / 2,
    r: RADIUS,
    stroke: `url(#${gradient})`,
    strokeLinecap: "round" as const,
    strokeDasharray: LENGTH,
    strokeDashoffset: LENGTH * (1 - filled),
  };
  return (
    <svg
      aria-hidden="true"
      data-testid="glass-ring"
      data-fraction={fraction.toFixed(4)}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      fill="none"
      className="gl-ring"
    >
      <defs>
        <linearGradient id={gradient} x2="1" y2="1">
          <stop className="gl-ring-from" />
          <stop offset="1" className="gl-ring-to" />
        </linearGradient>
      </defs>
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        strokeWidth={THICKNESS}
        className="gl-ring-track"
      />
      {/* Com zero, a ponta redonda ainda desenharia um ponto. */}
      {filled > 0 && (
        <>
          <circle {...arc} strokeWidth={GLOW} opacity={0.25} />
          <circle {...arc} strokeWidth={THICKNESS} />
        </>
      )}
    </svg>
  );
}
