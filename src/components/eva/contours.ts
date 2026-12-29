// Curvas de nível do Mapa Windy (#126), no lugar do Topo Map do kit, que depende do three.js. O relevo
// é fixo: morros e uma bacia somados numa grade, cortada em níveis por marching squares.

const HILLS = [
  { x: 0.24, y: 0.36, size: 0.2, height: 1 },
  { x: 0.4, y: 0.62, size: 0.16, height: 0.62 },
  { x: 0.72, y: 0.3, size: 0.17, height: 0.78 },
  { x: 0.82, y: 0.74, size: 0.2, height: 0.9 },
  { x: 0.55, y: 0.48, size: 0.12, height: -0.4 },
];

function elevation(x: number, y: number): number {
  const ripple = 0.05 * Math.sin(x * 17 + y * 6) * Math.cos(y * 13 - x * 5);
  return HILLS.reduce(
    (sum, { x: hx, y: hy, size, height }) =>
      sum + height * Math.exp(-((x - hx) ** 2 * 2.4 + (y - hy) ** 2) / (2 * size ** 2)),
    ripple,
  );
}

export const CONTOUR_WIDTH = 160;
export const CONTOUR_HEIGHT = 90;
const STEP = 2;

/** Um `d` de SVG por nível, do mais baixo ao mais alto. */
export function contourPaths(levels: readonly number[]): string[] {
  const cols = CONTOUR_WIDTH / STEP;
  const rows = CONTOUR_HEIGHT / STEP;
  const grid = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: cols + 1 }, (_, col) => elevation(col / cols, row / rows)),
  );
  return levels.map((level) => {
    let path = "";
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        // Cantos da célula no sentido horário, cada um com a posição na grade.
        const corners = [
          [col, row],
          [col + 1, row],
          [col + 1, row + 1],
          [col, row + 1],
        ];
        const cuts: string[] = [];
        for (let edge = 0; edge < 4; edge++) {
          const [ax, ay] = corners[edge];
          const [bx, by] = corners[(edge + 1) % 4];
          const a = grid[ay][ax];
          const b = grid[by][bx];
          if (a < level === b < level) continue;
          const t = (level - a) / (b - a);
          cuts.push(
            `${((ax + (bx - ax) * t) * STEP).toFixed(1)} ${((ay + (by - ay) * t) * STEP).toFixed(1)}`,
          );
        }
        for (let i = 0; i + 1 < cuts.length; i += 2) path += `M${cuts[i]}L${cuts[i + 1]}`;
      }
    }
    return path;
  });
}
