"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PerformanceMonitor, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { PART_LABELS, PhoneModel } from "./phone-model";

/**
 * Hero canvas. `progress` (0–1) comes from the page's scroll timeline and
 * drives the exploded view and the turn of the phone. On load the phone rises
 * and turns into place; a rim light slowly orbits for moving reflections;
 * pointer movement adds a small parallax tilt. Lighting uses local
 * Lightformers only (no HDR files fetched from a CDN).
 */
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

function Rig({ progress, reducedMotion, labelEls }: { progress: RefObject<number>; reducedMotion: boolean; labelEls?: RefObject<Record<string, HTMLElement | null>> }) {
  const group = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const explode = useRef(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const now = state.clock.elapsedTime;
    start.current ??= now;
    const intro = reducedMotion ? 1 : easeOutExpo(Math.min(1, (now - start.current) / 1.8));
    const p = progress.current ?? 0;

    explode.current = reducedMotion ? 0.35 : Math.min(1, p * 1.6);
    const idle = reducedMotion ? 0 : Math.sin(now * 0.5) * 0.06;
    // Turn from a gentle 3/4 view towards a side-on view as the layers open.
    const targetY = -0.45 - p * 0.75 + pointer.current.x * 0.18 + idle + (1 - intro) * 1.1;
    const targetX = 0.1 - pointer.current.y * 0.1 + p * 0.12;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, 4, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 4, dt);
    g.position.y = (reducedMotion ? 0 : Math.sin(now * 0.8) * 0.05) - (1 - intro) * 0.9;
    // Shrink slightly as the layers spread so the whole stack stays in frame.
    const s = THREE.MathUtils.damp(g.scale.x, (1 - explode.current * 0.24) * (0.86 + intro * 0.14), 6, dt);
    g.scale.setScalar(s);
  });

  return (
    <group ref={group} rotation={[0.12, 0.6, 0.04]} position={[0, -0.9, 0]} scale={0.86}>
      <PhoneModel explode={explode} sheen={!reducedMotion} labelEls={labelEls} />
    </group>
  );
}

/** A soft key light that slowly orbits, sweeping highlights over the metal. */
function OrbitingRim({ reducedMotion }: { reducedMotion: boolean }) {
  const light = useRef<THREE.SpotLight>(null);
  useFrame((state) => {
    const l = light.current;
    if (!l || reducedMotion) return;
    const t = state.clock.elapsedTime * 0.35;
    l.position.set(Math.cos(t) * 5, 2.5 + Math.sin(t * 0.7), Math.sin(t) * 5);
  });
  return <spotLight ref={light} position={[4, 3, 3]} angle={0.5} penumbra={1} intensity={28} distance={14} color="#cfe0ff" />;
}

export default function HeroScene({
  progress,
  reducedMotion,
  mobile,
  onReady,
}: {
  progress: RefObject<number>;
  reducedMotion: boolean;
  mobile: boolean;
  onReady?: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [dpr, setDpr] = useState(mobile ? 1.25 : 1.75);
  const labelEls = useRef<Record<string, HTMLElement | null>>({});
  const showLabels = !mobile && !reducedMotion;

  // Stop rendering when the hero is off-screen.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden>
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={dpr}
        camera={{ position: [0, 0, mobile ? 8.4 : 7.2], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={() => requestAnimationFrame(() => onReady?.())}
      >
        {/* Drop resolution on slower devices instead of dropping frames. */}
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(mobile ? 1.5 : 2, d + 0.25))}
        />
        <ambientLight intensity={0.15} />
        <directionalLight position={[3, 4, 5]} intensity={1.2} />
        <directionalLight position={[-4, -2, -3]} intensity={0.6} color="#5a98ff" />
        <OrbitingRim reducedMotion={reducedMotion} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[6, 1.2, 1]} />
          <Lightformer form="rect" intensity={1.6} position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[5, 1, -1]} rotation-y={-Math.PI / 2} scale={[3, 5, 1]} color="#c9d6ff" />
          <Lightformer form="ring" intensity={0.8} position={[0, -3, 4]} scale={2} />
        </Environment>
        <Rig progress={progress} reducedMotion={reducedMotion} labelEls={showLabels ? labelEls : undefined} />
        {!mobile && !reducedMotion && <Sparkles count={36} scale={[6, 5, 3]} size={1.6} speed={0.25} opacity={0.35} color="#8bb6ff" />}
        <ContactShadows position={[0, -2.05, 0]} opacity={0.55} scale={7} blur={2.6} far={3} resolution={mobile ? 128 : 256} />
      </Canvas>
      {/* Part labels: plain DOM, positioned from 3D anchors every frame. */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {PART_LABELS.map((l) => (
            <span
              key={l.key}
              ref={(el) => {
                labelEls.current[l.key] = el;
              }}
              className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium tracking-wide text-titanium-100 opacity-0 backdrop-blur-md will-change-transform"
            >
              <span className="mr-1.5 inline-block size-1.5 rounded-full bg-electric-400 align-middle" />
              {l.text}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
