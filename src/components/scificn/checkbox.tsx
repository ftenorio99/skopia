// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/checkbox/checkbox.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// só o desenho (sem o Radix), porque o controle é o botão em volta, e cores herdadas dele.
import type { HTMLAttributes } from "react";

import { cn } from "./utils";

export function CheckboxMark({
  checked,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-none border border-current",
        className,
      )}
      {...props}
    >
      {checked && <span className="size-2 bg-current" />}
    </span>
  );
}
