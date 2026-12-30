// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/notification-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só a caixa do ícone, porque o item da lista já é um link com título e texto, e não um aviso que se fecha; fora
// do leitor de tela; ícones em SVG próprio, no lugar do lucide-react; classes no kit.css.
export type NotificationType = "info" | "success" | "error";

const PATHS: Record<NotificationType, string> = {
  info: "M12 11v5.5M12 7.5v.01",
  success: "M8 12.5l2.8 2.8L16 9.5",
  error: "M12 7v6M12 16.5v.01",
};

export function NotificationIcon({ type }: { type: NotificationType }) {
  return (
    <span
      aria-hidden="true"
      data-slot="notification-icon"
      data-type={type}
      className="gl-notification-icon"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="9" />
        <path d={PATHS[type]} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
