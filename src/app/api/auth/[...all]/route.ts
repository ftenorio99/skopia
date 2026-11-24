import { toNextJsHandler } from "better-auth/next-js";

import { getAuth } from "@/lib/auth";

// Rotas do Better Auth (/api/auth/*). O Better Auth é criado só na primeira requisição,
// para o `next build` funcionar sem BETTER_AUTH_SECRET e sem DATABASE_URL.
export async function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
