import { getKairoWebUrl } from "@/lib/kairo/config";

import { TasksPanel } from "./tasks-panel";

// Componente de servidor do painel Tarefas: lê o endereço do kairo no servidor (SPEC-16), sem
// o token, e o passa ao painel do navegador.
export function TasksPanelServer() {
  return <TasksPanel kairoWebUrl={getKairoWebUrl()} />;
}
