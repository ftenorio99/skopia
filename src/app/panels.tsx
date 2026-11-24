import type { Panel } from "@/components/carousel/carousel";

// Painel de exemplo: só o título e o aviso. Os painéis reais entram nas #12 a #16.
function SamplePanel({ title }: { title: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-16">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">Em construção.</p>
    </div>
  );
}

// Lista fixa de painéis da página inicial, até o registro de painéis da #8.
export const samplePanels: Panel[] = [
  { id: "today", title: "Hoje", content: <SamplePanel title="Hoje" /> },
  { id: "agenda", title: "Agenda", content: <SamplePanel title="Agenda" /> },
  { id: "tasks", title: "Tarefas", content: <SamplePanel title="Tarefas" /> },
];
