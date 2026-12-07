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
};

// Alerta de preferência inválida: uma linha por campo, num único role="alert", fixo no topo
// e acima do carrossel. Deixa os cantos livres para "Configurações" e "Voltar". O valor
// guardado não aparece.
export function PreferencesAlert({ invalid }: { invalid: readonly InvalidField[] }) {
  if (invalid.length === 0) return null;
  return (
    <div
      role="alert"
      className="fixed top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 z-30 flex w-[max(16rem,calc(100%-20rem))] max-w-[28rem] -translate-x-1/2 flex-col gap-2 rounded-card border border-border bg-card px-4 py-3 text-sm text-destructive"
    >
      {invalid.map((field) => (
        <p key={field}>
          A preferência &quot;{FIELDS[field].name}&quot; tem um valor que o skopia não reconhece.
          Está valendo o padrão ({FIELDS[field].fallback}). Para corrigir, salve suas preferências
          em{" "}
          <Link
            href="/settings"
            className="underline underline-offset-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Configurações
          </Link>
          .
        </p>
      ))}
    </div>
  );
}
