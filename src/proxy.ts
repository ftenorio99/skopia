import { NextResponse, type NextRequest } from "next/server";

import { getSession } from "@/lib/auth/session";

export type Decision =
  { action: "next" } | { action: "redirect"; to: string } | { action: "unauthorized" };

export function decide(pathname: string, hasSession: boolean): Decision {
  if (pathname === "/login") {
    return hasSession ? { action: "redirect", to: "/" } : { action: "next" };
  }
  if (hasSession) return { action: "next" };
  if (pathname.startsWith("/api/")) return { action: "unauthorized" };
  return { action: "redirect", to: "/login" };
}

// Confere a sessão no banco em toda requisição coberta pelo matcher: rota nova nasce
// protegida. Route handlers e Server Actions protegidos ainda chamam requireSession()
// (ADR 0002).
export async function proxy(request: NextRequest) {
  const session = await getSession(request.headers);
  const decision = decide(request.nextUrl.pathname, session !== null);

  switch (decision.action) {
    case "redirect":
      return NextResponse.redirect(new URL(decision.to, request.url));
    case "unauthorized":
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    default:
      return NextResponse.next();
  }
}

export const config = {
  // Fora: rotas do Better Auth, o healthcheck e os arquivos estáticos.
  matcher: ["/((?!api/auth(?:/|$)|api/health(?:/|$)|_next/static|_next/image|favicon.ico).*)"],
};
