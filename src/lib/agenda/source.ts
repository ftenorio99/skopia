import { defineSource, type Source } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchAgenda } from "./fetch-agenda";
import type { AgendaResponse } from "./types";

const sources = new Map<string, Source<AgendaResponse>>();

// Com cache de leitura: mantém o mês anterior visível quando o kairo falha (F11, ADR 0004).
export function getAgendaSource(month: string): Source<AgendaResponse> {
  let source = sources.get(month);
  if (!source) {
    source = defineSource({
      key: `agenda-${month}`,
      fetcher: (signal) => fetchAgenda(month, signal),
      ...refreshPolicies.agenda,
      cache: true,
    });
    sources.set(month, source);
  }
  return source;
}
