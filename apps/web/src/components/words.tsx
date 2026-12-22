/** A headline whose two halves come in from the left and the right and meet. */
export function Words({ text, still = false }: { text: string; still?: boolean }) {
  if (still) return text;
  const words = text.split(' ');
  const half = Math.ceil(words.length / 2);
  return words.map((word, i) => {
    const left = i < half;
    return (
      <span key={i}>
        <span
          className={`inline-block max-w-full ${left ? 'in-left' : 'in-right'}`}
          style={{ '--i': left ? half - 1 - i : i - half } as React.CSSProperties}
        >
          {word}
        </span>
        {i < words.length - 1 && ' '}
      </span>
    );
  });
}
