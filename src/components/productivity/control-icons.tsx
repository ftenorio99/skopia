import type { ReactNode } from "react";

// Ícones dos controles da produtividade (SPEC-68), decorativos: o texto ao lado é o nome
// acessível. Desenhados em `currentColor`, no viewBox 24 × 24.

export type ControlIcon = "play" | "pause" | "reset" | "next" | "dismiss";

const PATHS: Record<ControlIcon, ReactNode> = {
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6.5" y="5.5" width="3.75" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.75" y="5.5" width="3.75" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  reset: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.5 4.5v4h4" />
    </>
  ),
  next: (
    <>
      <path d="M6 5.5v13l9-6.5z" fill="currentColor" stroke="none" />
      <path d="M18 5.5v13" />
    </>
  ),
  dismiss: <path d="M5 12.5l4.5 4.5L19 7.5" />,
};

export function ControlGlyph({ icon }: { icon: ControlIcon }) {
  return (
    <svg
      aria-hidden="true"
      data-icon={icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 shrink-0"
    >
      {PATHS[icon]}
    </svg>
  );
}
