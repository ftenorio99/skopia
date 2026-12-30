// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/chart.tsx` (gráfico de barras), sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia: barras
// em HTML, no lugar da Recharts; sem dica ao passar o mouse; as barras partem de `floor`, e não de zero, porque a
// temperatura pode ser negativa; fora do leitor de tela; classes no kit.css.
export function BarChart({
  data,
  floor,
  minBarPercent = 16,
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
    <span aria-hidden="true" data-slot="chart" data-testid={testId} className="nb-chart">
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
