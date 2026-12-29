// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `connectors.tsx`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: só um conector da parede, na variante `coupling` (plugue e tomada), decorativo e com tamanho em `em`;
// a parede, os fios, os textos e o som ficaram de fora. Estado novo: `contact`, com as metades encostando.
import "./styles/evangelion-connector.css";

export type ConnectorState = "severed" | "contact" | "seated";

export function EvaConnector({ state, className }: { state: ConnectorState; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid="eva-connector"
      data-state={state}
      className={className ? `eu-cb-bar ${className}` : "eu-cb-bar"}
    >
      <i className="eu-cb-half" data-side="plug">
        <i className="eu-cb-tab" />
      </i>
      <i className="eu-cb-half" data-side="socket" />
      <i className="eu-cb-latch" />
    </span>
  );
}
