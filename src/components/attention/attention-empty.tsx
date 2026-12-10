import Link from "next/link";

import { TASKS_EMPTY_CLASS, V2_GHOST_LINK_CLASS } from "@/lib/cabine-v2/classes";

export type AttentionEmptyKind = "clear" | "setup" | "problem";

// Ícone decorativo: verificação (nada pede você), engrenagem (configurar) ou alerta.
function EmptyIcon({ kind }: { kind: AttentionEmptyKind }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-8 text-v2-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "clear" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M8 12.5l2.5 2.5L16 9.5" />
        </>
      )}
      {kind === "setup" && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
        </>
      )}
      {kind === "problem" && (
        <>
          <path d="M12 3l9.5 17h-19z" />
          <path d="M12 10v4M12 17.5v.01" />
        </>
      )}
    </svg>
  );
}

// Vazio estruturado no lugar da lista (SPEC-86, seção 7): nada pede você, sem repositórios ou
// token ausente/recusado.
export function AttentionEmpty({
  kind,
  message,
  hint = null,
}: {
  kind: AttentionEmptyKind;
  message: string;
  hint?: string | null;
}) {
  return (
    <div className={TASKS_EMPTY_CLASS}>
      <EmptyIcon kind={kind} />
      <p className="text-sm text-v2-foreground">{message}</p>
      {hint && <p className="text-xs text-v2-muted">{hint}</p>}
      {kind === "setup" && (
        <Link href="/settings#central-de-atencao" className={V2_GHOST_LINK_CLASS}>
          Abrir Configurações
        </Link>
      )}
    </div>
  );
}
