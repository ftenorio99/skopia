"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { requireSession } from "@/lib/auth/session";
import { IDENTITY_COOKIE, identityCookieOptions } from "@/lib/preferences/identity-cookie";
import { parsePreferencesForm } from "@/lib/preferences/parse";
import { saveUserPreferences } from "@/lib/preferences/store";

import { panelIds } from "../panels";

export type SaveState =
  { status: "idle" } | { status: "saved" } | { status: "error"; message: string };

// Grava as preferências de /settings (SPEC-10). Usa só o usuário da sessão: um `userId`
// no formulário é ignorado. O revalidatePath do layout raiz atualiza o tema e a cor do
// <html> na própria tela, sem recarregar. O cookie de identidade leva a identidade salva
// para o /login (SPEC-72).
export async function savePreferences(
  _prevState: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const session = await requireSession();
  const result = parsePreferencesForm(formData, panelIds);
  if (!result.ok) {
    return { status: "error", message: `Não foi possível salvar: ${result.reason}.` };
  }
  await saveUserPreferences(session.user.id, result.value);
  (await cookies()).set(
    IDENTITY_COOKIE,
    result.value.identity,
    identityCookieOptions(process.env.BETTER_AUTH_URL),
  );
  revalidatePath("/", "layout");
  return { status: "saved" };
}
