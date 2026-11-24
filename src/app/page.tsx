import { SignOutButton } from "./sign-out-button";

// Placeholder até a primeira issue com painel (#7).
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-semibold tracking-tight">skopia</h1>
      <SignOutButton />
    </main>
  );
}
