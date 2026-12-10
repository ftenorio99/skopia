import Link from "next/link";

import type { InvalidField } from "@/lib/preferences/parse";

// Nome de cada preferência e o padrão que vale no lugar do valor não reconhecido (SPEC-10).
const FIELDS: Record<InvalidField, { name: string; fallback: string }> = {
  theme: { name: "Tema", fallback: "Escuro" },
  accent: { name: "Cor de ação", fallback: "Verde" },
  identity: { name: "Identidade visual", fallback: "Personal Cockpit" },
  panels: { name: "Painéis", fallback: "ordem original, abrindo no Hoje" },
  clocks: { name: "Relógios", fallback: "nenhum relógio adicional" },
  weatherLocation: { name: "Local do clima", fallback: "nenhum local configurado" },
  nightMode: { name: "Modo noturno", fallback: "desligado, das 22:00 às 06:00" },
  pomodoroDurations: {
    name: "Produtividade",
    fallback: "foco de 25 min, pausa curta de 5 min e pausa longa de 15 min",
  },
  productivityAlerts: {
    name: "Produtividade",
    fallback: "visual e som, sem notificações do navegador",
  },
  attentionRepos: { name: "Central de Atenção", fallback: "nenhum repositório" },
};

// Alerta de preferência inválida: uma linha por campo, num único role="alert", fixo logo abaixo
// da barra superior do shell (--shell-notice-top) e acima do carrossel, no Cabine v2 (SPEC-64).
// Fundo sólido, porque flutua sobre conteúdo. O valor guardado não aparece.
export function PreferencesAlert({ invalid }: { invalid: readonly InvalidField[] }) {
  if (invalid.length === 0) return null;
  return (
    <div
      role="alert"
      className="fixed top-(--shell-notice-top) left-1/2 z-30 flex w-[28rem] max-w-[calc(100%-2rem)] -translate-x-1/2 flex-col gap-2 rounded-v2-card border border-v2-border bg-v2-canvas px-4 py-3 text-sm text-v2-danger"
    >
      {invalid.map((field) => (
        <p key={field}>
          A preferência &quot;{FIELDS[field].name}&quot; tem um valor que o skopia não reconhece.
          Está valendo o padrão ({FIELDS[field].fallback}). Para corrigir, salve suas preferências
          em{" "}
          <Link
            href="/settings"
            className="text-v2-foreground underline underline-offset-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus"
          >
            Configurações
          </Link>
          .
        </p>
      ))}
    </div>
  );
}
