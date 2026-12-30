// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/specialized/sparkline-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// barras em HTML, no lugar da Recharts; sem dica ao passar o mouse nem toque; as barras partem de `floor`, e
// não de zero, porque a temperatura pode ser negativa; fora do leitor de tela; classes no kit.css.
export function Sparkline({
  data,
  floor,
  minBarPercent = 12,
  "data-testid": testId,
}: {
  data: readonly number[];
  floor: number;
  minBarPercent?: number;
  "data-testid"?: string;
}) {
  const max = Math.max(...data);
  const span = Math.max(max - floor, 1);
  const maxIndex = data.indexOf(max);
  return (
    <span aria-hidden="true" data-slot="sparkline" data-testid={testId} className="gl-sparkline">
      {data.map((value, index) => (
        <span
          key={index}
          data-max={index === maxIndex || undefined}
          style={{ height: `${Math.max(minBarPercent, ((value - floor) / span) * 100)}%` }}
        />
      ))}
    </span>
  );
}
