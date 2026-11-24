import { Carousel } from "@/components/carousel/carousel";

import { samplePanels } from "./panels";
import { SignOutButton } from "./sign-out-button";

// Página inicial: o carrossel de painéis (SPEC-7). O "Sair" fica no canto superior direito,
// fora do trilho, até ir para as configurações (#10).
export default function Home() {
  return (
    <main className="relative h-dvh w-dvw overflow-hidden">
      <h1 className="sr-only">skopia</h1>
      <Carousel panels={samplePanels} />
      <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] z-20">
        <SignOutButton />
      </div>
    </main>
  );
}
