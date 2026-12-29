// Copiado do Cosmic UI, do registro do site (https://cosmic-ui.com/r/react/orbit-loader.json, lido em
// 2026-12-29), de Left4code (LICENSE.txt, nesta pasta). Mudanças do Skopia: marcação React com os corpos
// movidos por CSS, na folha kit.css, e não por quadro em JavaScript, para parar no modo noturno e em painel
// fora de vista; sem o texto e sem anúncio, porque o estado da fonte já está escrito no painel.
const ORBITS = [
  { tilt: 0, lap: 1.6, start: 0 },
  { tilt: 60, lap: 2.3, start: 0.35 },
  { tilt: -60, lap: 3.1, start: 0.7 },
];

export function OrbitLoader({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="-50 -50 100 100"
      aria-hidden="true"
      data-slot="orbit-loader"
      className={`cx-orbit ${className}`}
    >
      {ORBITS.map(({ tilt, lap, start }) => {
        // Meia volta para cada lado: a horizontal é um cosseno, e a vertical, um seno, um quarto de
        // volta atrás dela.
        const duration = `${lap / 2}s`;
        return (
          <g key={tilt} transform={`rotate(${tilt})`}>
            <ellipse rx="44" ry="15" />
            <g
              className="cx-orbit-x"
              style={{ animationDuration: duration, animationDelay: `${-start * lap}s` }}
            >
              <circle
                r="4.5"
                className="cx-orbit-y"
                style={{ animationDuration: duration, animationDelay: `${-(start + 0.25) * lap}s` }}
              />
            </g>
          </g>
        );
      })}
      <circle r="8" className="cx-orbit-core" />
    </svg>
  );
}
