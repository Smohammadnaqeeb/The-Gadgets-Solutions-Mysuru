"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { PhoneModel } from "./phone-model";
import type { PhonePartId } from "./parts";

export type ViewSide = "front" | "back";

function Turntable({
  side,
  spin,
  opened,
  selected,
  onSelect,
}: {
  side: ViewSide;
  spin: number;
  opened: boolean;
  selected: PhonePartId | null;
  onSelect: (id: PhonePartId) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const explode = useRef(0);
  const [hovered, setHovered] = useState<PhonePartId | null>(null);

  useFrame((_, dt) => {
    explode.current = opened ? 0.75 : 0;
    const g = group.current;
    if (!g) return;
    // Opened: turn to a 3/4 angle so the separated inner layers are visible.
    const base = side === "front" ? (opened ? -0.95 : -0.35) : opened ? Math.PI + 0.95 : Math.PI - 0.35;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, base + spin, 5, dt);
    // Bottom-edge parts: tip the phone forward so the port and grille face the camera.
    const bottomFocus = selected === "charging_port" || selected === "speaker";
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, bottomFocus ? 0.72 : 0.08, 5, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, bottomFocus ? 0.35 : 0, 5, dt);
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, opened ? 0.78 : bottomFocus ? 0.85 : 1, 5, dt));
  });

  return (
    <group ref={group} rotation={[0.08, -0.35, 0]}>
      <PhoneModel explode={explode} interactive selected={selected} hovered={hovered} onSelect={onSelect} onHover={setHovered} />
    </group>
  );
}

/** Button-driven zoom (used on touch screens, where drag controls are off). */
function CameraDolly({ distance }: { distance: number }) {
  useFrame(({ camera }, dt) => {
    camera.position.z = THREE.MathUtils.damp(camera.position.z, distance, 5, dt);
  });
  return null;
}

export default function InteractiveScene(props: {
  side: ViewSide;
  spin: number;
  distance: number;
  opened: boolean;
  selected: PhonePartId | null;
  onSelect: (id: PhonePartId) => void;
  mobile: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => {
      io.disconnect();
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={props.mobile ? [1, 1.5] : [1, 2]}
        camera={{ position: [0, 0.3, 8], fov: 32 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.2} />
        <directionalLight position={[3, 4, 5]} intensity={1.3} />
        <directionalLight position={[-3, 2, -5]} intensity={0.8} color="#8bb6ff" />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[6, 1.2, 1]} />
          <Lightformer form="rect" intensity={1.5} position={[-5, 0, 0]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} />
          <Lightformer form="rect" intensity={1.5} position={[5, 0, 0]} rotation-y={-Math.PI / 2} scale={[4, 6, 1]} color="#5a98ff" />
          <Lightformer form="rect" intensity={1.2} position={[0, 0, -5]} scale={[6, 6, 1]} />
        </Environment>
        <Turntable side={props.side} spin={props.spin} opened={props.opened} selected={props.selected} onSelect={props.onSelect} />
        {props.mobile ? (
          // Touch: keep the page scrollable; rotate/zoom via the on-screen buttons.
          <CameraDolly distance={props.distance} />
        ) : (
          <OrbitControls enablePan={false} enableZoom minDistance={4.5} maxDistance={10} minPolarAngle={Math.PI / 4} maxPolarAngle={(3 * Math.PI) / 4} />
        )}
        <ContactShadows position={[0, -2.1, 0]} opacity={0.5} scale={7} blur={2.6} far={3} />
      </Canvas>
    </div>
  );
}
