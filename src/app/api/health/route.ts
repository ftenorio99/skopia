import { checkDatabase } from "@/db/health";

import packageJson from "../../../../package.json";

// Rota de saúde para o HEALTHCHECK da imagem e o `make up --wait`. Fica fora do proxy
// (sem sessão), confere o banco e informa a versão do app que está no ar.
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };
const { version } = packageJson;

export async function GET() {
  if (await checkDatabase()) {
    return Response.json({ status: "ok", database: "ok", version }, { headers });
  }
  return Response.json(
    { status: "error", database: "unavailable", version },
    { status: 503, headers },
  );
}
