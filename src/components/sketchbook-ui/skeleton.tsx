// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/skeleton/Skeleton.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só a variante de linha; o brilho é uma animação de opacidade no kit.css, que para nas pausas do Skopia.
import type { ComponentProps } from "react";

import { Outline } from "./outline";
import { SKELETON } from "./paths";

export function Skeleton({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="skeleton" className={`sk-skeleton ${className}`} {...props}>
      <Outline shape={SKELETON} />
    </div>
  );
}
