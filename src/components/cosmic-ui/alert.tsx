// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/alert.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: sem o botão de fechar e sem a saída animada, porque o aviso some sozinho; moldura Slant; brilho
// que pulsa só na moldura; classes na folha kit.css.
import type { ComponentProps, Ref } from "react";

import { Frame } from "./frame";
import { SLANT } from "./paths";

export function Alert({
  className = "",
  children,
  ...props
}: ComponentProps<"div"> & { ref?: Ref<HTMLDivElement> }) {
  return (
    <div data-slot="alert" {...props} className={`cx-alert ${className}`}>
      <Frame paths={SLANT} className="cx-pulse" />
      {children}
    </div>
  );
}

export function AlertTitle(props: ComponentProps<"p">) {
  return <p data-slot="alert-title" {...props} className="cx-title" />;
}

export function AlertDescription(props: ComponentProps<"p">) {
  return <p data-slot="alert-description" {...props} className="cx-alert-description" />;
}
