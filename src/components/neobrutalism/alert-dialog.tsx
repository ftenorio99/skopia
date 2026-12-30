// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/alert-dialog.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; o Dialog do Radix, que já está no projeto, com `role="alertdialog"`, no lugar do Base
// UI; tocar fora não tira o foco do diálogo; medidas para 667 × 375.
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentProps } from "react";

export const AlertDialog = DialogPrimitive.Root;

export function AlertDialogContent(props: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="alert-dialog-overlay"
        className="nb-overlay"
        onMouseDown={(event) => event.preventDefault()}
      />
      <DialogPrimitive.Content
        role="alertdialog"
        data-slot="alert-dialog-content"
        className="nb-dialog"
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

export function AlertDialogTitle(props: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title data-slot="alert-dialog-title" className="nb-dialog-title" {...props} />
  );
}

export function AlertDialogDescription(props: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="alert-dialog-description"
      className="nb-dialog-description"
      {...props}
    />
  );
}

export function AlertDialogFooter(props: ComponentProps<"div">) {
  return <div data-slot="alert-dialog-footer" className="nb-dialog-footer" {...props} />;
}
