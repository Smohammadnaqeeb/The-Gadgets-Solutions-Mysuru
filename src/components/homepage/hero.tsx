"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { MessageCircle, Gauge, Phone, Route, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhoneIllustration } from "@/components/3d/phone-illustration";
import { shouldRender3D, useRenderCapability } from "@/components/3d/use-render-capability";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const HeroScene = dynamic(() => import("@/components/3d/hero-scene"), { ssr: false });

/** Plain statements about how the service works (no business claims). */
const FACTS = [
  { icon: Gauge, text: "Indicative prices online" },
  { icon: Route, text: "Track every repair stage" },
  { icon: UserRoundCheck, text: "No account needed" },
];

export function Hero({
  city,
  brandCount,
  whatsappHref,
  telHref,
}: {
  city: string;
  brandCount: number;
  whatsappHref: string | null;
  telHref?: string | null;
}) {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const cap = useRenderCapability();
  const use3D = shouldRender3D(cap);
  const [sceneReady, setSceneReady] = useState(false);

  // Scroll timeline only. The entrance is pure CSS so it starts at first
  // paint (no flash of content re-animating after hydration).
  useGSAP(
    () => {
      if (cap.pending) return;
      const mm = gsap.matchMedia();
      // Desktop: pin the hero while the phone opens up.
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: section.current,
          start: "top top",
          end: "+=70%",
          pin: true,
          scrub: 0.6,
          onUpdate: (self) => (progress.current = self.progress),
        });
      });
      // Mobile/tablet: no pinning; progress follows the hero leaving the viewport.
      mm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: section.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
          onUpdate: (self) => (progress.current = self.progress),
        });
      });
      return () => mm.revert();
    },
    { scope: section, dependencies: [cap.pending] },
  );

  // Ambient light that follows the pointer (fine pointers only, rAF-throttled).
  useEffect(() => {
    const el = section.current;
    if (!el || cap.pending || cap.reducedMotion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--gx", `${((e.clientX - r.left) / r.width) * 100}%`);
        el.style.setProperty("--gy", `${((e.clientY - r.top) / r.height) * 100}%`);
      });
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
    };
  }, [cap.pending, cap.reducedMotion]);

  return (
    <section ref={section} aria-labelledby="hero-title" className="hero-glow relative isolate overflow-hidden">
      {/* Engineering grid backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.22] [background-image:linear-gradient(var(--color-graphite-800)_1px,transparent_1px),linear-gradient(90deg,var(--color-graphite-800)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_65%_45%,black,transparent)]"
      />
      <div className="container-page grid min-h-[calc(100svh-4rem)] items-center gap-6 pb-12 pt-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-16">
        <div className="relative z-10 order-2 lg:order-1">
          <h1 id="hero-title" className="type-machined text-display text-white">
            <span className="hero-chip text-titanium-sheen block pb-1" style={{ "--i": -4 } as React.CSSProperties}>
              Phone repair,
            </span>
            <span className="hero-chip text-titanium-sheen block pb-1" style={{ "--i": -3 } as React.CSSProperties}>
              opened up.
            </span>
          </h1>
          <p className="hero-chip prose-page mt-6 max-w-xl text-lg leading-relaxed text-titanium-300" style={{ "--i": -2 } as React.CSSProperties}>
            Screens, batteries, charging ports, cameras and more{brandCount ? ` for ${brandCount} phone brands` : ""} in {city}.
            See an indicative price before you visit, book a time, and follow your repair until it&apos;s ready.
          </p>
          <div className="hero-chip mt-9 flex flex-wrap items-center gap-3" style={{ "--i": -1 } as React.CSSProperties}>
            <Button asChild size="lg">
              <Link href="/booking">Book a repair</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/estimate">Check a price</Link>
            </Button>
            {telHref && (
              <Button asChild size="lg" variant="ghost">
                <a href={telHref}>
                  <Phone /> Call the shop
                </a>
              </Button>
            )}
            {whatsappHref ? (
              <Button asChild size="lg" variant="ghost">
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle /> WhatsApp us
                </a>
              </Button>
            ) : (
              <span className="inline-flex items-center gap-2 px-2 text-sm text-titanium-500" title="The shop's WhatsApp number has not been configured yet">
                <MessageCircle className="size-4" aria-hidden /> WhatsApp not yet available
              </span>
            )}
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-titanium-400">
            {FACTS.map(({ icon: Icon, text }, i) => (
              <li key={text} className="hero-chip flex items-center gap-2" style={{ "--i": i } as React.CSSProperties}>
                <Icon aria-hidden className="size-4 text-electric-400" strokeWidth={1.8} />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative order-1 h-[40svh] min-h-64 w-full max-w-[560px] justify-self-center sm:h-auto sm:aspect-square lg:order-2 lg:aspect-[4/5]">
          {/* Breathing electric halo behind the phone (CSS only). */}
          <div aria-hidden className="hero-breathe pointer-events-none absolute inset-[12%] -z-10 rounded-full bg-[radial-gradient(circle,rgb(47_125_255/0.28),transparent_65%)] blur-2xl" />
          {/* Static illustration first; the 3D scene fades in over it once its first frame is ready. */}
          <PhoneIllustration
            className={cn(
              "absolute inset-0 h-full w-full transition-opacity duration-700",
              use3D && sceneReady ? "opacity-0" : "opacity-100",
            )}
          />
          {use3D && (
            <div className={cn("absolute inset-0 transition-opacity duration-1000", sceneReady ? "opacity-100" : "opacity-0")}>
              <HeroScene progress={progress} reducedMotion={cap.reducedMotion} mobile={cap.mobile} onReady={() => setSceneReady(true)} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
