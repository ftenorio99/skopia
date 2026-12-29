// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/progress/progress.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// barra na largura toda do mostrador e sem o Radix: aqui ela é decorativa, e o contador carrega a informação.
const CELLS = 20;

export function Progress({ value }: { value: number }) {
  const pct = Math.min(Math.max(value, 0), 100);
  const filled = Math.round((pct / 100) * CELLS);
  return (
    <div
      className="sf-font"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.25rem",
        color: "var(--sf-green)",
        textShadow: "var(--sf-text-glow-green)",
        lineHeight: 1,
        whiteSpace: "pre",
      }}
    >
      <span style={{ color: "var(--sf-muted)" }}>[</span>
      <span>{"=".repeat(filled) + " ".repeat(CELLS - filled)}</span>
      <span style={{ color: "var(--sf-muted)" }}>]</span>
      <span style={{ color: "var(--sf-muted)", textAlign: "right", width: "4ch" }}>
        {Math.round(pct)}%
      </span>
    </div>
  );
}
