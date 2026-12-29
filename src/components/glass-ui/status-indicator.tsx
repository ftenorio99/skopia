// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/specialized/status-indicator-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; decorativo, sem o "Status: green" para o leitor de tela; tom neutro; o texto do
// estado ao lado.
export type StatusTone = "ok" | "warn" | "danger" | "idle";

export function StatusIndicator({ tone }: { tone: StatusTone }) {
  return <span aria-hidden="true" data-tone={tone} className="gl-status-dot" />;
}
