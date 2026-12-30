// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/progress.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; elementos nativos no lugar do Base UI; é só desenho, porque o número ao lado já
// diz o valor; sem a transição da largura.
export function Progress({ fraction }: { fraction: number }) {
  return (
    <span
      aria-hidden="true"
      data-testid="neobrutal-progress"
      data-fraction={fraction.toFixed(3)}
      className="nb-progress"
    >
      <span data-edge={fraction > 0 && fraction < 1} style={{ width: `${fraction * 100}%` }} />
    </span>
  );
}
