// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/checkbox-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só o desenho, sem o Radix, porque quem conclui a tarefa é o botão em volta; fora do leitor de tela; marca em
// SVG próprio, no lugar do lucide-react; classes no kit.css.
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
      className="gl-checkbox"
    >
      {checked && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5}>
          <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
