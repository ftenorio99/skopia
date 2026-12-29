// Numeral na Orbitron, que não tem algarismos tabulares ("1" tem menos da metade da largura do "0"): cada
// caractere vai numa célula de largura fixa, para o relógio não pular (#138, CA5). O leitor de tela lê o
// texto inteiro; as células são desenhadas pelo CSS, para o texto não se repetir.
export function CosmicDigits({ text }: { text: string }) {
  return (
    <span className="cosmic-digits">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((char, index) => (
          <span key={index} data-char={char} data-digit={/\d/.test(char) || undefined} />
        ))}
      </span>
    </span>
  );
}
