// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/spinner/spinner.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`
// e quadros trocados por CSS, não por `setInterval`: param com o painel fora de vista, no modo noturno
// e com "Reduzir movimento". Sem `role="status"`: o estado da fonte já é anunciado em texto.
const FRAMES = ["|", "/", "-", "\\"];

export function Spinner() {
  return (
    <span aria-hidden="true" className="sf-font sf-spinner">
      <span>
        {FRAMES.map((frame) => (
          <span key={frame}>{frame}</span>
        ))}
      </span>
    </span>
  );
}
