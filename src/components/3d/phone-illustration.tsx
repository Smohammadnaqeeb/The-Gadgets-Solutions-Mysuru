/**
 * Static exploded-view illustration — the fallback when WebGL is unavailable,
 * on data-saver connections, and during first paint before 3D loads.
 * Pure SVG, no JavaScript.
 */
export function PhoneIllustration({ className }: { className?: string }) {
  // Layers drawn back to front, offset diagonally to suggest an exploded view.
  const layers = [
    { dx: 92, dy: -58, fill: "url(#tgs-back)", label: "Back glass" },
    { dx: 46, dy: -29, fill: "#121a16", label: "Logic board" },
    { dx: 0, dy: 0, fill: "url(#tgs-frame)", label: "Frame" },
    { dx: -46, dy: 29, fill: "#25272c", label: "Battery" },
    { dx: -92, dy: 58, fill: "url(#tgs-screen)", label: "Screen" },
  ];
  return (
    <svg viewBox="0 0 520 620" role="img" aria-label="Exploded view of a smartphone showing screen, battery, frame, logic board and back glass" className={className}>
      <defs>
        <linearGradient id="tgs-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d4d7dc" />
          <stop offset="0.45" stopColor="#8c9099" />
          <stop offset="1" stopColor="#b8bcc3" />
        </linearGradient>
        <linearGradient id="tgs-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b3e45" />
          <stop offset="1" stopColor="#22242a" />
        </linearGradient>
        <linearGradient id="tgs-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#02040a" />
          <stop offset="0.6" stopColor="#081631" />
          <stop offset="1" stopColor="#010205" />
        </linearGradient>
        <radialGradient id="tgs-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#2f7dff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#2f7dff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="260" cy="320" rx="240" ry="240" fill="url(#tgs-glow)" />
      <g transform="translate(260 310) skewY(-8)">
        {layers.map((l, i) => (
          <g key={l.label} transform={`translate(${l.dx} ${l.dy})`} opacity={0.55 + i * 0.11}>
            <rect x="-86" y="-176" width="172" height="352" rx="26" fill={l.fill} stroke="#3a3d44" strokeWidth="1.2" />
            {l.label === "Screen" && (
              <>
                <rect x="-74" y="-164" width="148" height="328" rx="18" fill="none" stroke="#000" strokeWidth="5" />
                <rect x="-18" y="-156" width="36" height="10" rx="5" fill="#000" />
                <path d="M-70 92 C -20 40, 30 40, 72 70" stroke="#2f7dff" strokeOpacity="0.55" strokeWidth="2.5" fill="none" />
                <path d="M-70 112 C -20 64, 30 64, 72 92" stroke="#2f7dff" strokeOpacity="0.3" strokeWidth="2" fill="none" />
              </>
            )}
            {l.label === "Battery" && <rect x="-40" y="-20" width="80" height="26" rx="4" fill="#3a3d44" />}
            {l.label === "Logic board" && (
              <>
                <rect x="-56" y="-150" width="40" height="40" rx="4" fill="#1b1c20" />
                <rect x="-4" y="-146" width="52" height="30" rx="4" fill="#1b1c20" />
              </>
            )}
            {l.label === "Back glass" && (
              <g transform="translate(-48 -128)">
                <rect x="-28" y="-28" width="64" height="64" rx="16" fill="#2b2d33" stroke="#4a4d55" />
                <circle cx="-8" cy="-8" r="11" fill="#05070c" stroke="#c2c5cc" strokeWidth="3" />
                <circle cx="16" cy="4" r="11" fill="#05070c" stroke="#c2c5cc" strokeWidth="3" />
                <circle cx="-8" cy="16" r="11" fill="#05070c" stroke="#c2c5cc" strokeWidth="3" />
              </g>
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
