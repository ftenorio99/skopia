// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/terminal/terminal.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// decorativo, sem rolagem, texto de 12 px e o ponto da barra de título parado, para só o cursor piscar.
import type { HTMLAttributes } from "react";

import { cn } from "./utils";

export type TerminalLine = { type: "input" | "output" | "error"; text: string };

const COLORS = { input: "var(--sf-green)", output: "var(--sf-muted)", error: "var(--sf-red)" };
const PREFIXES = { input: ">", output: " ", error: "✕" };

export function Terminal({
  title,
  lines,
  failed = false,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  title: string;
  lines: readonly TerminalLine[];
  failed?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("sf-font flex flex-col overflow-hidden bg-(--sf-surface) text-xs", className)}
      {...props}
    >
      <div className="flex items-center gap-2 border-b border-(--sf-border) bg-(--sf-surface-raised) px-3 py-1.5 text-[0.6875rem] tracking-widest text-(--sf-muted) uppercase">
        {title}
        <span
          className="ml-auto size-1.5 rounded-full"
          style={{
            background: failed ? "var(--sf-red)" : "var(--sf-green)",
            boxShadow: failed ? "var(--sf-glow-red)" : "var(--sf-glow-green)",
          }}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 leading-5">
        {lines.map(({ type, text }) => (
          <p key={text} className="flex gap-2" style={{ color: COLORS[type] }}>
            <span className="w-[1ch] shrink-0">{PREFIXES[type]}</span>
            <span className="min-w-0 truncate">{text}</span>
          </p>
        ))}
        <p className="flex items-center gap-2 text-(--sf-muted)">
          <span className="w-[1ch] shrink-0">&gt;</span>
          <span
            data-testid="scifi-terminal-cursor"
            className="sf-blink h-3.5 w-2 bg-(--sf-green) shadow-(--sf-glow-green)"
          />
        </p>
      </div>
    </div>
  );
}
