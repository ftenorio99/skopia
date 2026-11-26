import { GHOST_LINK_CLASS } from "@/app/ghost-link";

// Link para criar tarefa no kairo (SPEC-16): abre a página de tarefas dele numa aba nova, sem
// o token. Sem endereço válido, não aparece.
export function CreateTaskLink({ href }: { href: string | null }) {
  if (href === null) return null;
  return (
    <a
      href={`${href}/tarefas`}
      target="_blank"
      rel="noopener noreferrer"
      className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
    >
      Nova tarefa no kairo
    </a>
  );
}
