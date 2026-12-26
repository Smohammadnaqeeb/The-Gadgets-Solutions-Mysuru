"use client";

import Link from "next/link";
import { useRef } from "react";
import { cn } from "@/lib/utils";

const MAX_TILT = 5; // degrees

/**
 * Card-shaped link with a pointer-following spotlight border and a subtle 3D
 * tilt. Tilt runs only for fine pointers that can hover; touch devices get the
 * CSS press feedback instead, and reduced motion disables the tilt in CSS.
 * Updates are written to CSS variables (no React re-render per move).
 */
export function TiltLink({ href, className, children, style }: { href: string; className?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const frame = useRef(0);

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.style.setProperty("--rx", `${(0.5 - y) * MAX_TILT}deg`);
        el.style.setProperty("--ry", `${(x - 0.5) * MAX_TILT}deg`);
      }
    });
  };
  const onLeave = () => {
    cancelAnimationFrame(frame.current);
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };

  return (
    <Link ref={ref} href={href} onPointerMove={onMove} onPointerLeave={onLeave} className={cn("card-interactive group block", className)} style={style}>
      {children}
    </Link>
  );
}
