// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/stepper-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; só mostra o andamento, sem as abas nem o estado do original; os passos são
// marcas fora do leitor de tela, porque o texto ao lado ("2 sessões") já diz o andamento.
export function Stepper({ steps, completed }: { steps: number; completed: number }) {
  return (
    <span aria-hidden="true" data-testid="glass-stepper" className="gl-stepper">
      {Array.from({ length: steps }, (_, index) => {
        const status = index < completed ? "completed" : index === completed ? "active" : "pending";
        return (
          <span key={index} data-status={status} className="gl-step">
            {status === "completed" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                <path d="M6 12.5l4 4L18 8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              index + 1
            )}
          </span>
        );
      })}
    </span>
  );
}
