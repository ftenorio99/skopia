// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/checkbox.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia: só o desenho, sem o
// Base UI, porque quem conclui a tarefa é o botão em volta; fora do leitor de tela; marca em SVG próprio, no lugar do
// lucide-react; classes no kit.css.
export function CheckboxMark({
  checked,
  "data-testid": testId,
}: {
  checked: boolean;
  "data-testid"?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="checkbox"
      data-testid={testId}
      data-state={checked ? "checked" : "unchecked"}
      className="nb-checkbox"
    >
      {checked && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={4}>
          <path d="M4 12.5l5 5L20 6.5" strokeLinecap="square" />
        </svg>
      )}
    </span>
  );
}
