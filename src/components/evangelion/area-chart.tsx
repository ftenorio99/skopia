// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `area-chart.tsx`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: só a faixa entre duas linhas, decorativa e sem eixos, legenda, dica nem
// texto; estica com a caixa (`preserveAspectRatio="none"`).
import "./styles/evangelion-area-chart.css";

export type Pt = [number, number];

// monotone cubic (Fritsch-Carlson): smooth, never overshoots the data
export function monotonePath(p: Pt[]): string {
  const n = p.length;
  if (n < 2) return "";
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(p[i + 1][0] - p[i][0]);
    m.push((p[i + 1][1] - p[i][1]) / (dx[i] || 1));
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  const at = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;
  let d = `M${at(...p[0])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${at(p[i][0] + h, p[i][1] + t[i] * h)} ${at(p[i + 1][0] - h, p[i + 1][1] - t[i + 1] * h)} ${at(...p[i + 1])}`;
  }
  return d;
}

/** Os pontos vão de 0 a 1 nos dois eixos, com o y para baixo. */
export function EvaAreaBand({
  top,
  base,
  className,
}: {
  top: Pt[];
  base: Pt[];
  className?: string;
}) {
  const scale = (points: Pt[]) => points.map(([x, y]): Pt => [x * 400, 6 + y * 88]);
  const up = monotonePath(scale(top));
  const down = monotonePath(scale(base));
  const back = monotonePath(scale(base).reverse()).replace(/^M/, "L");
  return (
    <svg
      viewBox="0 0 400 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-testid="eva-area"
      className={className ? `eu-ac-svg ${className}` : "eu-ac-svg"}
    >
      {[6, 50, 94].map((y) => (
        <line key={y} className="eu-ac-grid" x1={0} x2={400} y1={y} y2={y} />
      ))}
      <path className="eu-ac-area" d={`${up}${back}Z`} />
      <path className="eu-ac-line" data-side="base" d={down} />
      <path className="eu-ac-line" d={up} />
      {scale(top).map(([x]) => (
        <line key={x} className="eu-ac-stop" x1={x} x2={x} y1={90} y2={100} />
      ))}
    </svg>
  );
}
