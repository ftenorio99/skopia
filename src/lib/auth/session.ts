import { headers } from "next/headers";

import { getAuth } from "./index";

export type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export async function getSession(requestHeaders: Headers) {
  return getAuth().api.getSession({ headers: requestHeaders });
}

// Obrigatório no início de todo route handler e toda Server Action protegidos: o proxy
// cobre as rotas, mas não é a única barreira (ADR 0002).
export async function requireSession(): Promise<Session> {
  const session = await getSession(await headers());
  if (!session) throw new Error("Não autenticado");
  return session;
}
