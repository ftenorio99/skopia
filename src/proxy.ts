import { NextResponse, type NextRequest } from "next/server";

import { getSession } from "@/lib/auth/session";

export type Decision =
  { action: "next" } | { action: "redirect"; to: string } | { action: "unauthorized" };

const OAUTH_NAVIGATION_PATHS = new Set(["/api/spotify/auth/start", "/api/spotify/auth/callback"]);

export function decide(pathname: string, hasSession: boolean): Decision {
  if (pathname === "/login") {
    return hasSession ? { action: "redirect", to: "/" } : { action: "next" };
  }
  if (hasSession) return { action: "next" };
  if (OAUTH_NAVIGATION_PATHS.has(pathname)) {
    return { action: "redirect", to: "/login" };
  }
  if (pathname.startsWith("/api/")) return { action: "unauthorized" };
  return { action: "redirect", to: "/login" };
}

// Confere a sessão no banco em toda requisição coberta pelo matcher: rota nova nasce
// protegida. Route handlers e Server Actions protegidos ainda chamam requireSession()
// (ADR 0002).
export async function proxy(request: NextRequest) {
  // Envio nativo do formulário de login, sem o JavaScript: o 303 volta ao formulário por
  // GET, sem ler o corpo. Vem antes da sessão, porque o 307 de quem já entrou reenviaria
  // as credenciais para / (SPEC-59).
  if (request.method === "POST" && request.nextUrl.pathname === "/login") {
    const response = NextResponse.redirect(new URL("/login", request.url), 303);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const session = await getSession(request.headers);
  const decision = decide(request.nextUrl.pathname, session !== null);

  switch (decision.action) {
    case "redirect": {
      const isOAuthNav = OAUTH_NAVIGATION_PATHS.has(request.nextUrl.pathname);
      const response = NextResponse.redirect(
        new URL(decision.to, request.url),
        isOAuthNav ? 302 : undefined,
      );
      if (isOAuthNav) {
        response.headers.set("Cache-Control", "no-store");
      }
      return response;
    }
    case "unauthorized":
      return NextResponse.json(
        { error: "unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    default:
      return NextResponse.next();
  }
}

export const config = {
  // Fora: rotas do Better Auth, o healthcheck, os ativos estáticos do Next e os ativos públicos da PWA.
  matcher: [
    "/((?!api/auth(?:/|$)|api/health(?:/|$)|_next/static(?:/|$)|_next/image(?:/|$)|favicon\\.ico$|manifest\\.webmanifest$|icons/(?:icon-192\\.png|icon-512\\.png|icon-maskable-512\\.png|apple-touch-icon\\.png|icon\\.svg)$).*)",
  ],
};
