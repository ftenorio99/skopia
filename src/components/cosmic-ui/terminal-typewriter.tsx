// Copiado do Cosmic UI (https://cosmic-ui.com/r/react/terminal-typewriter.json, lido em 2026-12-29), de
// Left4code (em LICENSE.txt, nesta pasta). Mudanças do Skopia: linhas em React, com a digitação feita por CSS,
// e não por temporizador a cada letra; fora do leitor de tela, porque o estado do mapa já é anunciado na
// barra de baixo; sem repetição; classes na folha kit.css.
import type { CSSProperties } from "react";

export type TerminalLine = { text: string; kind?: "command" | "output" | "error" };

// Letras por segundo dos comandos, e pausas do original.
const SPEED = 38;
const AFTER_COMMAND = 0.28;
const AFTER_OUTPUT = 0.11;

export function TerminalTypewriter({ lines }: { lines: readonly TerminalLine[] }) {
  const starts = lines.map((_, index) =>
    lines
      .slice(0, index)
      .reduce(
        (total, { kind, text }) =>
          total + (kind === "command" ? text.length / SPEED + AFTER_COMMAND : AFTER_OUTPUT),
        0,
      ),
  );
  return (
    <div data-slot="terminal-typewriter" className="cx-terminal">
      {lines.map(({ text, kind = "output" }, index) => (
        <p
          key={`${index}-${text}`}
          data-kind={kind}
          style={
            {
              "--cx-start": `${starts[index].toFixed(2)}s`,
              "--cx-chars": text.length,
              "--cx-type": `${(text.length / SPEED).toFixed(2)}s`,
            } as CSSProperties
          }
        >
          <span>{text}</span>
          {index === lines.length - 1 && <i data-testid="cosmic-terminal-caret" />}
        </p>
      ))}
    </div>
  );
}
