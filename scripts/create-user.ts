// Cria o usuário único do skopia ou redefine a senha dele.
// Uso: SKOPIA_USER_EMAIL=<e-mail> SKOPIA_USER_PASSWORD=<senha> make user-create
// Na imagem Docker, roda empacotado como tools/create-user.mjs.
import { pathToFileURL } from "node:url";

import { createOrResetUser } from "@/lib/auth/create-user";

export function readUserInput(env: NodeJS.ProcessEnv): { email: string; password: string } {
  const email = env.SKOPIA_USER_EMAIL;
  const password = env.SKOPIA_USER_PASSWORD;
  if (!email) throw new Error("Defina SKOPIA_USER_EMAIL com o e-mail do usuário.");
  if (!password) throw new Error("Defina SKOPIA_USER_PASSWORD com a senha do usuário.");
  return { email, password };
}

async function main() {
  const { email, password } = readUserInput(process.env);
  const normalizedEmail = email.trim().toLowerCase();
  const { created } = await createOrResetUser({ email, password });
  console.log(
    created
      ? `Usuário ${normalizedEmail} criado.`
      : `Senha de ${normalizedEmail} redefinida; as sessões abertas foram encerradas.`,
  );
}

// Só roda quando executado direto (tsx ou tools/create-user.mjs), não quando o teste
// importa o readUserInput.
const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main()
    .then(() => process.exit(0))
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
