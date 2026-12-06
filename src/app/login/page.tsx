import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Entrar · skopia",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <div className="flex w-full max-w-[360px] flex-col gap-6">
        <h1 className="text-center text-2xl font-semibold">skopia</h1>
        <LoginForm />
      </div>
    </main>
  );
}
