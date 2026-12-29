// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/checkbox.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: só o desenho, sem o Zag.js, porque quem conclui a tarefa é o botão em volta; fora do leitor de
// tela; marca em SVG próprio, no lugar do lucide-react; classes na folha kit.css.
import { Frame } from "./frame";
import { BOX } from "./paths";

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
      className="cx-checkbox"
    >
      <Frame paths={BOX} />
      <svg viewBox="0 0 24 24">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    </span>
  );
}
