// Copiado do Cosmic UI (https://cosmic-ui.com/r/react/radar-scan.json, lido em 2026-12-29), de Left4code
// (em LICENSE.txt, nesta pasta). Mudanças do Skopia: SVG em React, com o feixe e os alvos animados por CSS, e
// não por JavaScript a cada quadro; sem rótulos nem foco nos alvos e fora do leitor de tela, porque o texto ao
// lado já diz o que há; alvo com tom de erro; classes na folha kit.css.
import type { CSSProperties } from "react";

export type RadarTarget = {
  id: string;
  // Graus, com 0 em cima, no sentido horário.
  angle: number;
  // 0 é o centro, e 1, a borda.
  distance: number;
  tone?: "default" | "danger";
};

const RINGS = [96, 72, 48, 24];
const TICKS = Array.from({ length: 36 }, (_, index) => index * 10);
// Largura do rastro do feixe, em graus.
const TRAIL = 40;

// Ponto a `angle` graus e `radius` do centro de uma caixa de 200. Uma casa decimal: o servidor e o
// navegador escrevem o mesmo número.
function at(angle: number, radius: number): [number, number] {
  const turn = (angle * Math.PI) / 180;
  const round = (value: number) => Math.round(value * 10) / 10;
  return [round(100 + Math.sin(turn) * radius), round(100 - Math.cos(turn) * radius)];
}

export function RadarScan({
  targets,
  gradientId,
}: {
  targets: readonly RadarTarget[];
  gradientId: string;
}) {
  const [trailX, trailY] = at(-TRAIL, 96);
  return (
    <svg aria-hidden="true" data-slot="radar-scan" viewBox="0 0 200 200" className="cx-radar">
      <defs>
        <linearGradient id={gradientId}>
          <stop offset="0" stopColor="var(--cx-primary)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--cx-primary)" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <g className="cx-radar-scope">
        {RINGS.map((radius) => (
          <circle key={radius} cx="100" cy="100" r={radius} />
        ))}
        <path d="M100 4V196M4 100H196" />
        {TICKS.map((angle) => {
          const [x1, y1] = at(angle, 96);
          const [x2, y2] = at(angle, angle % 30 ? 92 : 86);
          return <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </g>
      <g className="cx-radar-beam">
        <path
          d={`M100 100L${trailX} ${trailY}A96 96 0 0 1 100 4Z`}
          fill={`url(#${gradientId})`}
          stroke="none"
        />
        <line x1="100" y1="100" x2="100" y2="4" />
      </g>
      {targets.map(({ id, angle, distance, tone = "default" }) => {
        const [cx, cy] = at(angle, distance * 92);
        return (
          <circle
            key={id}
            data-target={id}
            data-tone={tone}
            className="cx-radar-target"
            cx={cx}
            cy={cy}
            r="7"
            // O alvo acende quando o feixe passa por ele.
            style={{ "--cx-radar-turn": angle / 360 } as CSSProperties}
          />
        );
      })}
    </svg>
  );
}
