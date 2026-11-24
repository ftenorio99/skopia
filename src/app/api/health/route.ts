// Rota de saúde para o HEALTHCHECK da imagem e o `make up --wait`.
// Ainda sem banco: a issue #6 acrescenta a checagem dele ao corpo.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
