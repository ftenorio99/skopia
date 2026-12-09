import type { Metadata } from "next";

import { LOGIN_BRAND_CLASS, LOGIN_COLUMN_CLASS } from "@/lib/cabine-v2/classes";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Entrar · skopia",
};

// Login no Cabine v2 (SPEC-72): fundo atmosférico da identidade e marca em Atkinson, sem fonte
// display. Os enfeites da marca existem nas três identidades e só aparecem na sua.
export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-v2-backdrop pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-v2-foreground">
      <div className={LOGIN_COLUMN_CLASS}>
        <div className="flex flex-col items-center gap-2">
          <h1 className={LOGIN_BRAND_CLASS}>
            <span
              aria-hidden="true"
              data-login-ornament="square"
              className="hidden size-2 bg-v2-accent precision:inline-block"
            />
            skopia
          </h1>
          <span
            aria-hidden="true"
            data-login-ornament="rule"
            className="hidden h-0.5 w-6 bg-v2-accent cockpit:block"
          />
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
