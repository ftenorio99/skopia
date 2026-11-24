// Usuário de teste do e2e, criado no banco skopia_e2e pelo projeto `setup` (ADR 0003).
// A senha só vale nesse banco local de teste: não é credencial de uso real.
export const E2E_USER = {
  email: "e2e@skopia.test",
  password: "senha-de-teste-e2e-sem-uso-real",
  name: "E2E",
};

// Sessão salva pelo projeto `auth` e reaproveitada pelos testes (fora do git, no .gitignore).
export const AUTH_FILE = "playwright/.auth/user.json";
