// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/progress/Progress.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// decorativa, porque o contador ao lado traz a informação; só o rabisco como preenchimento; recorte por CSS.
import { useId } from "react";

import { Outline } from "./outline";
import { PROGRESS, SCRIBBLE } from "./paths";

export function Progress({ fraction }: { fraction: number }) {
  const pattern = useId();
  return (
    <span
      aria-hidden="true"
      data-slot="progress"
      data-testid="sketch-progress"
      className="sk-progress"
    >
      <Outline shape={PROGRESS} />
      <span style={{ width: `${Math.min(1, Math.max(0, fraction)) * 100}%` }}>
        <svg width="100%" height="100%">
          <pattern id={pattern} width="100" height="30" patternUnits="userSpaceOnUse">
            <path d={SCRIBBLE} className="sk-scribble" />
          </pattern>
          <rect width="100%" height="100%" fill={`url(#${pattern})`} />
        </svg>
      </span>
    </span>
  );
}
