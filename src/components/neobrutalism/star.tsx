// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/stars/s4.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só decoração, fora do leitor de tela; contorno na cor do texto; preenchida ou vazia pelo CSS.
export function Star({ filled = true, className = "" }: { filled?: boolean; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      data-filled={filled}
      viewBox="-6 -6 212 212"
      className={`nb-star ${className}`}
    >
      <path d="M158.727 195 100 150.193 41.273 195l22.353-72.545L5 77.545l72.546-.101L100 5l22.455 72.444 72.545.102-58.626 44.909z" />
    </svg>
  );
}
