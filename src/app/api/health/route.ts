import { checkDatabase } from "@/db/health";

// Rota de saúde para o HEALTHCHECK da imagem e o `make up --wait`. Fica fora do proxy
// (sem sessão) e confere o banco.
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  if (await checkDatabase()) {
    return Response.json({ status: "ok", database: "ok" }, { headers });
  }
  return Response.json({ status: "error", database: "unavailable" }, { status: 503, headers });
}
