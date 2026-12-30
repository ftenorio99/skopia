// Numeral na Caveat, que não tem algarismos tabulares: cada caractere vai numa célula de largura fixa, para o relógio
// não pular (#164, CA5). O leitor de tela lê o texto inteiro; as células são desenhadas pelo CSS, para o texto não se
// repetir.
export function SketchDigits({ text }: { text: string }) {
  return (
    <span className="sketch-digits">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((char, index) => (
          <span key={index} data-char={char} />
        ))}
      </span>
    </span>
  );
}
