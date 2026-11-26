import type { Panel } from "@/components/carousel/carousel";
import { TasksPanelServer } from "@/components/tasks/tasks-panel-server";
import { TodayPanel } from "@/components/today/today-panel";
import type { PanelConfig } from "@/lib/panels/resolve-panels";
import type { ClockConfig } from "@/lib/preferences/clocks";

// Painel de exemplo: só o título e o aviso. O painel real entra na #14.
function SamplePanel({ title }: { title: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-16">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">Em construção.</p>
    </div>
  );
}

// Registro de painéis da página inicial: id, título e conteúdo de cada um. A ordem, os ocultos
// e o painel inicial vêm da configuração (SPEC-8).
export function buildPanelRegistry(clocks: ClockConfig[] = []): Panel[] {
  return [
    { id: "today", title: "Hoje", content: <TodayPanel clocks={clocks} /> },
    { id: "agenda", title: "Agenda", content: <SamplePanel title="Agenda" /> },
    { id: "tasks", title: "Tarefas", content: <TasksPanelServer /> },
  ];
}

export const panelRegistry: Panel[] = buildPanelRegistry();

// Ids do registro, na ordem: o envio de /settings precisa citar cada um exatamente uma vez.
export const panelIds = panelRegistry.map((panel) => panel.id);

// Configuração padrão: ordem do registro, nenhum painel oculto, abre no "Hoje". Vale quando o
// usuário não salvou painéis em /settings ou quando o valor salvo é inválido (SPEC-10).
export const defaultPanelConfig: PanelConfig = {
  order: panelIds,
  hidden: [],
  initial: "today",
};
