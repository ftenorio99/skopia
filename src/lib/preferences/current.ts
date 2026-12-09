import { cookies, headers } from "next/headers";
import { cache } from "react";

import { defaultPanelConfig } from "@/app/panels";
import { getSession } from "@/lib/auth/session";

import { parseIdentityCookie, IDENTITY_COOKIE } from "./identity-cookie";
import { parsePreferences, type Preferences } from "./parse";
import { getUserPreferences } from "./store";

// Preferências de quem fez a requisição, lidas uma vez por requisição (o layout e a página
// chamam as duas). Sem sessão (ex.: /login), os padrões, sem consultar a tabela, com a
// identidade do cookie de apresentação (SPEC-72).
export const getCurrentPreferences = cache(async (): Promise<Preferences> => {
  const requestHeaders = await headers();
  const session = await getSession(requestHeaders);
  if (!session) {
    const cookie = (await cookies()).get(IDENTITY_COOKIE)?.value;
    return {
      ...parsePreferences(undefined, defaultPanelConfig),
      identity: parseIdentityCookie(cookie),
    };
  }
  const row = await getUserPreferences(session.user.id);
  return parsePreferences(row, defaultPanelConfig);
});
