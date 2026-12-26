"use client";

import { cn } from "@/lib/utils";
import { PHONE_PARTS, type PhonePartId } from "@/components/3d/parts";

/**
 * 2D interactive damage selector (front + back view). Works without WebGL and
 * is fully keyboard/screen-reader accessible: each hotspot is a real button.
 */
const HOTSPOTS: { id: PhonePartId; view: "front" | "back"; x: number; y: number }[] = [
  { id: "screen", view: "front", x: 50, y: 42 },
  { id: "speaker", view: "front", x: 64, y: 93 },
  { id: "charging_port", view: "front", x: 46, y: 96 },
  { id: "battery", view: "front", x: 50, y: 66 },
  { id: "camera", view: "back", x: 30, y: 18 },
  { id: "back_panel", view: "back", x: 52, y: 58 },
  { id: "motherboard", view: "back", x: 66, y: 24 },
];

function PhoneOutline({ view }: { view: "front" | "back" }) {
  return (
    <svg viewBox="0 0 120 240" className="h-full w-full" aria-hidden>
      <rect x="4" y="4" width="112" height="232" rx="20" fill="#16171a" stroke="#8c9099" strokeWidth="2" />
      {view === "front" ? (
        <>
          <rect x="10" y="10" width="100" height="220" rx="15" fill="#050608" />
          <rect x="48" y="15" width="24" height="7" rx="3.5" fill="#000" stroke="#2a2c31" />
          <rect x="22" y="150" width="76" height="40" rx="6" fill="none" stroke="#2a2c31" strokeDasharray="3 3" />
          <rect x="50" y="233" width="12" height="3" rx="1.5" fill="#000" />
        </>
      ) : (
        <>
          <rect x="12" y="12" width="44" height="44" rx="11" fill="#2b2d33" stroke="#3a3d44" />
          <circle cx="25" cy="25" r="7" fill="#05070c" stroke="#b8bcc3" strokeWidth="1.5" />
          <circle cx="43" cy="34" r="7" fill="#05070c" stroke="#b8bcc3" strokeWidth="1.5" />
          <circle cx="25" cy="43" r="7" fill="#05070c" stroke="#b8bcc3" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

export function DamageSelector({
  selected,
  onSelect,
  className,
}: {
  selected: PhonePartId | null;
  onSelect: (id: PhonePartId) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-6 sm:gap-10", className)} role="group" aria-label="Select the damaged part">
      {(["front", "back"] as const).map((view) => (
        <figure key={view} className="flex flex-col items-center">
          <div className="relative aspect-[1/2] w-full max-w-[180px]">
            <PhoneOutline view={view} />
            {HOTSPOTS.filter((h) => h.view === view).map((h) => {
              const part = PHONE_PARTS.find((p) => p.id === h.id)!;
              const active = selected === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelect(h.id)}
                  aria-pressed={active}
                  aria-label={`${part.label}: ${part.hint}`}
                  style={{ left: `${h.x}%`, top: `${h.y}%` }}
                  className={cn(
                    "absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border transition-[background-color,transform,border-color] duration-200",
                    active
                      ? "scale-110 border-electric-400 bg-electric-500"
                      : "border-titanium-400/70 bg-black/60 hover:scale-110 hover:border-electric-400",
                  )}
                >
                  <span className={cn("size-2 rounded-full", active ? "bg-white" : "bg-titanium-300")} />
                </button>
              );
            })}
          </div>
          <figcaption className="mt-3 text-sm text-titanium-500">{view === "front" ? "Front" : "Back"}</figcaption>
        </figure>
      ))}
    </div>
  );
}
