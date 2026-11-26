// Contrato de `GET /api/tasks`, usado pelo route handler e pelo navegador (por isso sem
// `server-only`). Só os campos que o painel usa (SPEC-15).

import type { KairoRepeat } from "@/lib/kairo/types";

export type TaskItem = {
  id: string;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  listName: string | null;
  repeat: KairoRepeat | null;
  completedAt: string | null;
  createdAt: string;
  // Ocorrência futura de uma recorrente: só concluível quando não é `virtual` (SPEC-16).
  virtual?: boolean;
};

export type TasksResponse = {
  tasks: TaskItem[];
  // `true` quando há mais concluídas no kairo do que as enviadas.
  completedTruncated: boolean;
  syncedAt: string;
};
