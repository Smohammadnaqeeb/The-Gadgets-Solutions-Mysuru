/**
 * Brand mark. Uses the owner's uploaded logo when configured (Admin →
 * Settings); otherwise a neutral phone-and-screw glyph with the name as text.
 */
export function Wordmark({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  return (
    <span className="flex items-center gap-2.5">
      {logoUrl ? (
        // Owner-uploaded asset of unknown aspect ratio: plain img keeps it intact.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="h-8 w-auto max-w-28 object-contain" />
      ) : (
        <svg width="22" height="28" viewBox="0 0 22 28" fill="none" aria-hidden className="text-white">
          <rect x="1" y="1" width="20" height="26" rx="5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="8" y="3.6" width="6" height="1.6" rx="0.8" fill="currentColor" />
          <circle cx="11" cy="16" r="3.2" stroke="var(--color-electric-500)" strokeWidth="1.6" />
          <path d="M9.6 16h2.8" stroke="var(--color-electric-500)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
      <span className="type-wide text-[0.95rem] font-semibold leading-none tracking-tight text-white">{name}</span>
    </span>
  );
}
