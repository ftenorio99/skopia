// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/modal/Modal.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; o comportamento vem do Dialog do Radix, que já está no projeto, com
// `role="alertdialog"`; só a variante adesivo; tocar fora não tira o foco do diálogo; medidas para 667 × 375.
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentProps } from "react";

import { Tape } from "./card";
import { Outline } from "./outline";
import { STICKY } from "./paths";

export const Modal = DialogPrimitive.Root;

export function ModalContent({
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="modal-overlay"
        className="sk-overlay"
        onMouseDown={(event) => event.preventDefault()}
      />
      <DialogPrimitive.Content
        role="alertdialog"
        data-slot="modal-content"
        className="sk-modal"
        {...props}
      >
        <Outline shape={STICKY} shadow />
        <Tape />
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function ModalTitle(props: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="modal-title" className="sk-modal-title" {...props} />;
}

export function ModalDescription(props: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="modal-description"
      className="sk-modal-description"
      {...props}
    />
  );
}

export function ModalFooter(props: ComponentProps<"div">) {
  return <div data-slot="modal-footer" className="sk-modal-footer" {...props} />;
}
