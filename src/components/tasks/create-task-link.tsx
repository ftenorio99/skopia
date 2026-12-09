import { AGENDA_CONTROL_CLASS } from "@/lib/cabine-v2/classes";

// Link para criar tarefa no kairo (SPEC-16): abre a página de tarefas dele numa aba nova, sem
// o token. Sem endereço válido, não aparece. No Cabine v2 (SPEC-70), tem o desenho dos
// controles da Agenda, com o ícone "+".
export function CreateTaskLink({ href }: { href: string | null }) {
  if (href === null) return null;
  return (
    <a
      href={`${href}/tarefas`}
      target="_blank"
      rel="noopener noreferrer"
      className={`${AGENDA_CONTROL_CLASS} gap-2 px-3 text-sm whitespace-nowrap text-v2-foreground`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5 text-v2-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
      Nova tarefa no kairo
    </a>
  );
}
