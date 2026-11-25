"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth/client";
import { clearAllCache, getLocalStorage } from "@/lib/runtime/cache";

// Botão fantasma do docs/design.md. Fica no placeholder da página inicial até as
// configurações (#10).
export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    // O cache de leitura sai antes, mesmo que o signOut falhe (SPEC-9).
    clearAllCache(getLocalStorage());
    try {
      await authClient.signOut();
    } catch {
      // Sem resposta do servidor, a sessão continua: o botão volta para tentar de novo.
      setPending(false);
      return;
    }
    // Apaga de novo o que uma busca em andamento tenha gravado durante o signOut.
    clearAllCache(getLocalStorage());
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      className="min-h-11 rounded-base px-4 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}
