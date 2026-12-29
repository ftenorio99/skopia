// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/button-group.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças
// do Skopia: moldura Bevel no grupo, a opção escolhida (`aria-pressed`) com uma moldura própria e classes
// na folha kit.css.
import type { ComponentProps } from "react";

import { Frame } from "./frame";
import { BEVEL, CHIP } from "./paths";

export function ButtonGroup({ children, ...props }: ComponentProps<"div">) {
  return (
    <div role="group" data-slot="button-group" {...props} className="cx-button-group">
      <Frame paths={BEVEL} />
      {children}
    </div>
  );
}

export function ButtonGroupItem({ children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" data-slot="button-group-item" {...props}>
      <Frame paths={CHIP} />
      {children}
    </button>
  );
}
