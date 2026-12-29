// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/modal-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; o desfoque é uma camada só, no vidro da caixa, e não também no fundo; sem o ✕
// com texto em inglês; tocar fora não tira o foco do diálogo.
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentProps } from "react";

export const Modal = DialogPrimitive.Root;

export function ModalContent({
  className = "",
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="gl-overlay"
        onMouseDown={(event) => event.preventDefault()}
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={`gl-modal ${className}`}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

export function ModalTitle(props: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className="gl-modal-title" {...props} />;
}

export function ModalDescription(props: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className="gl-modal-description"
      {...props}
    />
  );
}

export function ModalFooter(props: ComponentProps<"div">) {
  return <div data-slot="dialog-footer" className="gl-modal-footer" {...props} />;
}
