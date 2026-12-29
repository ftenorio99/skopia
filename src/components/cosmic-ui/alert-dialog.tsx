// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/alert-dialog.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças
// do Skopia: montado só enquanto está aberto, sem gatilho e sem saída animada; Esc fecha, porque dispensar
// o aviso não perde nada; o foco inicial vem de quem usa; clicar fora não tira o foco; moldura HUD; classes na folha kit.css.
"use client";

import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useId, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";

import { Frame } from "./frame";
import { HUD } from "./paths";

export function AlertDialog({
  title,
  description,
  pulse,
  contentRef,
  initialFocus,
  onDismiss,
  onKeyDown,
  children,
}: {
  title: ReactNode;
  description: ReactNode;
  pulse: boolean;
  contentRef: Ref<HTMLDivElement>;
  initialFocus: () => HTMLElement | null;
  onDismiss: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  children: ReactNode;
}) {
  const service = useMachine(dialog.machine, {
    id: useId(),
    role: "alertdialog",
    open: true,
    closeOnInteractOutside: false,
    closeOnEscape: true,
    initialFocusEl: initialFocus,
    onOpenChange: ({ open }) => {
      if (!open) onDismiss();
    },
  });
  const api = dialog.connect(service, normalizeProps);

  return createPortal(
    <>
      <div {...api.getBackdropProps()} className="cx-overlay" />
      <div
        {...api.getPositionerProps()}
        // Clicar fora não tira o foco do aviso, que continua recebendo o teclado.
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) event.preventDefault();
        }}
        className="cx-dialog-position"
      >
        <div
          {...api.getContentProps()}
          ref={contentRef}
          data-slot="alert-dialog-content"
          data-pulse={pulse}
          onKeyDown={onKeyDown}
          className="cx-dialog"
        >
          <Frame paths={HUD} className={pulse ? "cx-pulse" : undefined} />
          <div {...api.getTitleProps()} className="cx-dialog-title">
            {title}
          </div>
          <div {...api.getDescriptionProps()} className="cx-dialog-description">
            {description}
          </div>
          <div className="cx-dialog-footer">{children}</div>
        </div>
      </div>
    </>,
    document.body,
  );
}
