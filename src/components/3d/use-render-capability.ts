"use client";

import { useSyncExternalStore } from "react";

export type RenderCapability = {
  /** Still determining (first client render) — render the static fallback meanwhile. */
  pending: boolean;
  webgl: boolean;
  reducedMotion: boolean;
  /** Data saver or very low memory: prefer the static fallback. */
  constrained: boolean;
  /** Small touch screen: use lighter settings. */
  mobile: boolean;
};

const SERVER: RenderCapability = { pending: true, webgl: false, reducedMotion: false, constrained: false, mobile: false };

let snapshot: RenderCapability | null = null;

function detect(): RenderCapability {
  let webgl = false;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null;
    webgl = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl = false;
  }
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return {
    pending: false,
    webgl,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    constrained: Boolean(nav.connection?.saveData) || (typeof nav.deviceMemory === "number" && nav.deviceMemory < 2),
    mobile: window.matchMedia("(max-width: 767px), (pointer: coarse)").matches,
  };
}

function subscribe(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const handler = () => {
    snapshot = detect();
    onChange();
  };
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}

function getSnapshot() {
  snapshot ??= detect();
  return snapshot;
}

/** Client capability detection with a stable server snapshot (no hydration mismatch). */
export function useRenderCapability(): RenderCapability {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
}

/** Should a 3D scene be rendered at all? */
export function shouldRender3D(c: RenderCapability) {
  return !c.pending && c.webgl && !c.constrained;
}
