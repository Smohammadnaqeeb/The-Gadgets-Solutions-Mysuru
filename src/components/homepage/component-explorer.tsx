"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RotateCcw, RotateCw, ZoomIn, ZoomOut, Layers, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/badge";
import { DamageSelector } from "@/components/devices/damage-selector";
import { PHONE_PARTS, partById, type DeviceComponent, type PhonePartId } from "@/components/3d/parts";
import { shouldRender3D, useRenderCapability } from "@/components/3d/use-render-capability";
import type { ViewSide } from "@/components/3d/interactive-scene";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const InteractiveScene = dynamic(() => import("@/components/3d/interactive-scene"), { ssr: false });

export type ExplorerService = {
  slug: string;
  name: string;
  shortDescription: string;
  component: DeviceComponent;
  fromPaise: number | null;
  priceIsDemo: boolean;
  requiresInspection: boolean;
};

/** Parts on the back of the phone: switch view automatically when selected. */
const BACK_PARTS: PhonePartId[] = ["camera", "back_panel"];

export function ComponentExplorer({ services }: { services: ExplorerService[] }) {
  const cap = useRenderCapability();
  const use3D = shouldRender3D(cap);
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState<PhonePartId | null>("screen");
  const [side, setSide] = useState<ViewSide>("front");
  const [opened, setOpened] = useState(false);
  const [spin, setSpin] = useState(0);
  const [distance, setDistance] = useState(8);

  const select = (id: PhonePartId) => {
    setSelected(id);
    if (BACK_PARTS.includes(id)) setSide("back");
    else if (id === "screen") setSide("front");
    if (id === "battery" || id === "motherboard") setOpened(true);
  };

  const part = selected ? partById(selected) : null;
  const matches = part ? services.filter((s) => s.component === part.component) : [];

  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
      <div>
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-graphite-800 bg-[radial-gradient(ellipse_at_50%_40%,#101626_0%,#000_70%)]">
          {use3D ? (
            <>
              <InteractiveScene side={side} spin={spin} distance={distance} opened={opened} selected={selected} onSelect={select} mobile={cap.mobile} />
              <p className="pointer-events-none absolute left-4 top-4 text-xs text-titanium-500">
                {cap.mobile ? "Tap a part to select it" : "Drag to rotate, scroll to zoom, click a part"}
              </p>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-8">
              <DamageSelector selected={selected} onSelect={select} className="w-full max-w-md" />
            </div>
          )}
        </div>

        {use3D && (
          <div className="mt-3 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Phone view controls">
            <div className="flex rounded-md border border-graphite-700 p-0.5" role="radiogroup" aria-label="View">
              {(["front", "back"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={side === s}
                  onClick={() => setSide(s)}
                  className={cn(
                    "rounded px-3 py-1.5 text-sm capitalize transition-colors",
                    side === s ? "bg-graphite-800 text-white" : "text-titanium-400 hover:text-white",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" aria-pressed={opened} onClick={() => setOpened((o) => !o)}>
              {opened ? <Smartphone /> : <Layers />} {opened ? "Close up" : "Open up"}
            </Button>
            <Button variant="ghost" size="icon" aria-label="Rotate left" onClick={() => setSpin((s) => s - Math.PI / 6)}>
              <RotateCcw />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Rotate right" onClick={() => setSpin((s) => s + Math.PI / 6)}>
              <RotateCw />
            </Button>
            {cap.mobile && (
              <>
                <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => setDistance((d) => Math.max(5, d - 1))}>
                  <ZoomIn />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => setDistance((d) => Math.min(10, d + 1))}>
                  <ZoomOut />
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      <div>
        {/* Keyboard/screen-reader friendly part list — always available. */}
        <div role="radiogroup" aria-label="Phone part" className="flex flex-wrap gap-2">
          {PHONE_PARTS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={selected === p.id}
              onClick={() => select(p.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                selected === p.id
                  ? "border-electric-500 bg-electric-500/15 text-white"
                  : "border-graphite-700 text-titanium-400 hover:border-graphite-600 hover:text-white",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div aria-live="polite" className="mt-8 min-h-[18rem]">
          <AnimatePresence mode="wait">
            {part && (
              <motion.div
                key={part.id}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <h3 className="type-wide text-h3 font-semibold text-white">{part.label}</h3>
                <p className="mt-1 text-titanium-400">{part.hint}</p>

                {matches.length ? (
                  <ul className="mt-6 divide-y divide-graphite-800 border-y border-graphite-800">
                    {matches.map((s) => (
                      <li key={s.slug} className="py-5">
                        <div className="flex items-baseline justify-between gap-4">
                          <Link href={`/services/${s.slug}`} className="font-medium text-white hover:text-electric-300">
                            {s.name}
                          </Link>
                          <span className="tabular shrink-0 text-sm text-titanium-300">
                            {s.fromPaise !== null ? (
                              <span className="inline-flex items-center gap-2">
                                from {formatINR(s.fromPaise)} {s.priceIsDemo && <DemoBadge />}
                              </span>
                            ) : (
                              "Quote after inspection"
                            )}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-titanium-400">{s.shortDescription}</p>
                        <div className="mt-3 flex flex-wrap gap-4 text-sm">
                          <Link href={`/estimate?service=${s.slug}`} className="text-electric-400 hover:underline">
                            Price for my phone
                          </Link>
                          <Link href={`/booking?service=${s.slug}`} className="text-titanium-300 hover:text-white hover:underline">
                            Book this repair
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-6 text-sm text-titanium-400">
                    No repair service is configured for this part yet.{" "}
                    <Link href="/contact" className="text-electric-400 hover:underline">
                      Ask the shop
                    </Link>
                    .
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
