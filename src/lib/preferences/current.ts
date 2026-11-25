import { headers } from "next/headers";
import { cache } from "react";

import { defaultPanelConfig } from "@/app/panels";
import { getSession } from "@/lib/auth/session";

import { parsePreferences, type Preferences } from "./parse";
import { getUserPreferences } from "./store";

// Preferências de quem fez a requisição, lidas uma vez por requisição (o layout e a página
// chamam as duas). Sem sessão (ex.: /login), os padrões, sem consultar a tabela.
export const getCurrentPreferences = cache(async (): Promise<Preferences> => {
  const requestHeaders = await headers();
  const session = await getSession(requestHeaders);
  if (!session) return parsePreferences(undefined, defaultPanelConfig);
  const row = await getUserPreferences(session.user.id);
  return parsePreferences(row, defaultPanelConfig);
});
