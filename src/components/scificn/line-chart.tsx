// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/line-chart/line-chart.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// só a grade, as linhas e os pontos: sem eixos escritos (9 px no kit), legenda nem animação de entrada. O SVG
// estica com o cartão, sem medir a largura.
import type { SVGAttributes } from "react";

export type LinePoint = readonly [x: number, y: number];

const TONES = { ACTIVE: "var(--sf-green)", DEFAULT: "var(--sf-muted)" };
const GRID = [0, 1 / 3, 2 / 3, 1];
// Folga para o ponto e o brilho não serem cortados na borda.
const PAD = 8;
const at = (value: number) => (PAD + value * (100 - 2 * PAD)).toFixed(1);

// Pontos de 0 a 1, com o eixo `y` para baixo.
export function LineChart({
  series,
  ...props
}: SVGAttributes<SVGSVGElement> & {
  series: readonly { variant: keyof typeof TONES; points: readonly LinePoint[] }[];
}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" {...props}>
      {GRID.map((line) => (
        <path
          key={line}
          d={`M0 ${at(line)}H100`}
          stroke="var(--sf-border)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {series.map(({ variant, points }) => {
        const line = points.map(([x, y], i) => `${i ? "L" : "M"}${at(x)} ${at(y)}`).join("");
        // Um traço de comprimento zero com ponta redonda é um ponto que não achata com o SVG.
        const dots = points.map(([x, y]) => `M${at(x)} ${at(y)}h0`).join("");
        return (
          <g key={variant} stroke={TONES[variant]} strokeLinecap="round" strokeLinejoin="round">
            <path d={line} strokeWidth={6} opacity={0.15} vectorEffect="non-scaling-stroke" />
            <path d={line} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <path d={dots} strokeWidth={6} vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </svg>
  );
}
