/**
 * Renders owner-provided plain text as paragraphs. Lines starting with "# "
 * become headings; everything else is escaped text (no HTML injection).
 */
export function LegalText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-5 leading-relaxed text-titanium-300">
      {blocks.map((b, i) =>
        b.startsWith("# ") ? (
          <h2 key={i} className="type-wide pt-4 text-h3 font-semibold text-white">
            {b.slice(2)}
          </h2>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {b}
          </p>
        ),
      )}
    </div>
  );
}
