/** Plain text with blank-line paragraph breaks -> <p> elements. No Markdown, no HTML. */
export function Paragraphs({ text, className }: { text?: string | null; className?: string }) {
  if (!text) return null;
  const parts = text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
  return (
    <>
      {parts.map((p, i) => (
        <p key={i} className={className}>
          {p}
        </p>
      ))}
    </>
  );
}
