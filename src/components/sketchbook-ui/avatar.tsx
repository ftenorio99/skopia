// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/avatar/Avatar.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia: só o círculo
// tremido, com um símbolo pelo tipo no lugar da foto e das iniciais; fora do leitor de tela; as classes vão para o
// kit.css.
import { Outline } from "./outline";
import { AVATAR } from "./paths";

const SYMBOLS = {
  info: "M12.2 11.5C12 14 11.8 16 12 18.5M12 6.2v.1",
  success: "M5.5 12.8C7 14 8.5 15.5 9.8 17.3C12 13 15 9 18.8 6.5",
  error: "M12.2 4.5C12 8 11.9 11 12 14.2M12 19v.1",
};

export function Avatar({ type }: { type: keyof typeof SYMBOLS }) {
  return (
    <span aria-hidden="true" data-slot="avatar" data-type={type} className="sk-avatar">
      <Outline shape={AVATAR} />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
        <path d={SYMBOLS[type]} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
