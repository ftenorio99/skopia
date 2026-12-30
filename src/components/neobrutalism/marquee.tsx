// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/marquee.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; um texto só, repetido em duas metades iguais, para a volta não ter emenda; a duração
// segue o tamanho do texto; fora do leitor de tela, porque o aviso já diz o texto.
export function Marquee({ text }: { text: string }) {
  const copies = Math.max(1, Math.ceil(100 / (text.length + 4)));
  const half = Array.from({ length: copies }, (_, index) => <span key={index}>{text}</span>);
  return (
    <div aria-hidden="true" data-testid="neobrutal-marquee" className="nb-marquee">
      <div style={{ animationDuration: `${Math.max(12, Math.round(text.length / 6))}s` }}>
        <div>{half}</div>
        <div>{half}</div>
      </div>
    </div>
  );
}
