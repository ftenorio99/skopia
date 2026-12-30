// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/toast/Toast.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só o desenho e a entrada; sem ícone e sem botão de fechar, porque quem usa decide quando ele sai.
import type { ComponentProps } from "react";

import { Tape } from "./card";
import { Outline } from "./outline";
import { TOAST } from "./paths";

export function Toast({ className = "", children, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="toast" className={`sk-toast ${className}`} {...props}>
      <Outline shape={TOAST} shadow />
      <Tape />
      {children}
    </div>
  );
}
