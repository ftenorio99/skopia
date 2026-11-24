import { createAuthClient } from "better-auth/react";

// Só em Client Components. O login passa por aqui (rota HTTP do Better Auth) para o
// limite de tentativas valer.
export const authClient = createAuthClient();
