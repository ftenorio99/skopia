// Copiado do Cosmic UI, do registro do site (https://cosmic-ui.com/r/react/signal-meter.json, lido em
// 2026-12-29), de Left4code (LICENSE.txt, nesta pasta). Mudanças do Skopia: o desenho virou marcação React
// com animação em CSS, na folha kit.css, para parar no modo noturno e em painel fora de vista; o tom vem de
// quem usa, e o nível não é anunciado, porque o texto do painel já diz o estado.
const BARS = 5;

export function SignalMeter({
  level,
  tone,
  live,
}: {
  // Barras acesas, de 0 a 5.
  level: number;
  tone: "default" | "warn" | "danger";
  // As barras acesas respiram.
  live: boolean;
}) {
  return (
    <span data-slot="signal-meter" data-tone={tone} data-live={live} className="cx-meter">
      {Array.from({ length: BARS }, (_, index) => (
        <span
          key={index}
          data-on={index < level}
          style={{ height: `${((index + 1) / BARS) * 100}%`, animationDelay: `${index * 140}ms` }}
        />
      ))}
    </span>
  );
}
