// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/button-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; só as variantes principal e secundária; sem os efeitos de passar o mouse, porque
// o aparelho é de toque; a onda do teclado sai do meio; foco com o anel da Cabine.
"use client";

import { useEffect, useRef, useState, type ComponentProps, type MouseEvent } from "react";

const RIPPLE_MS = 600;

export function Button({
  variant = "secondary",
  className = "",
  children,
  onClick,
  ...props
}: ComponentProps<"button"> & { variant?: "default" | "secondary" }) {
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const pointer = event.detail > 0;
    setRipple({
      x: pointer ? event.clientX - rect.left : rect.width / 2,
      y: pointer ? event.clientY - rect.top : rect.height / 2,
      id: event.timeStamp,
    });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setRipple(null), RIPPLE_MS);
    onClick?.(event);
  }

  return (
    <button
      type="button"
      data-slot="button"
      data-variant={variant}
      className={`gl-btn ${className}`}
      onClick={handleClick}
      {...props}
    >
      {ripple && (
        <span
          key={ripple.id}
          aria-hidden="true"
          data-testid="glass-ripple"
          className="gl-ripple"
          style={{ left: ripple.x, top: ripple.y }}
        />
      )}
      {children}
    </button>
  );
}
