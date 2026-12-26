"use client";

import { useMemo, useRef, type RefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { PhonePartId } from "./parts";

/**
 * Procedural smartphone built from primitives (no third-party model assets).
 * Layers, front to back: screen glass → battery → frame → logic board →
 * camera module → back glass. `explode` (0–1, read every frame from a ref so
 * scroll updates never re-render React) separates the layers along Z.
 */

const W = 1.5;
const H = 3.1;
const D = 0.16;
const R = 0.2;

const ELECTRIC = new THREE.Color("#2f7dff");
/** Scratch vector for projecting label anchors (reused every frame). */
const SCRATCH = new THREE.Vector3();

type Props = {
  explode: RefObject<number>;
  selected?: PhonePartId | null;
  hovered?: PhonePartId | null;
  interactive?: boolean;
  onSelect?: (id: PhonePartId) => void;
  onHover?: (id: PhonePartId | null) => void;
  /** Animated reflection sweeping across the screen glass. */
  sheen?: boolean;
  /**
   * DOM label elements (rendered outside the canvas) keyed by part. Their
   * positions are projected from 3D anchors each frame; they fade in as the
   * layers separate. No extra React roots are created.
   */
  labelEls?: RefObject<Record<string, HTMLElement | null>>;
};

/** Gradient strip used for the moving screen reflection. */
function useSheenTexture() {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 16;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.44, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.4)");
    grad.addColorStop(0.56, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 16);
    const tex = new THREE.CanvasTexture(c);
    // Clamped (not repeated) so the band fully leaves the glass between sweeps;
    // the texture (not the plane) is rotated, so nothing spills past the screen.
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.center.set(0.5, 0.5);
    tex.rotation = -0.45;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

export const PART_LABELS: { key: string; text: string; position: [number, number, number] }[] = [
  { key: "screen", text: "Display", position: [0.9, 0.9, 0.1] },
  { key: "battery", text: "Battery", position: [0.75, -0.6, 0.05] },
  { key: "board", text: "Logic board", position: [0.78, 1.15, 0] },
  { key: "camera", text: "Camera", position: [-0.2, 1.55, -0.1] },
  { key: "back", text: "Back glass", position: [0.9, -1.1, -0.1] },
];

function useScreenTexture() {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 1060;
    const g = c.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, "#02040a");
    bg.addColorStop(0.55, "#06122b");
    bg.addColorStop(1, "#010205");
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    // Soft electric arcs: a calm "wallpaper", not a fake UI.
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.strokeStyle = `rgba(47,125,255,${0.08 + i * 0.05})`;
      g.lineWidth = 2 + i * 1.4;
      g.ellipse(256, 760 + i * 26, 420 - i * 46, 210 - i * 22, -0.25, Math.PI * 1.05, Math.PI * 1.95);
      g.stroke();
    }
    // Dynamic-island style cut-out.
    g.fillStyle = "#000";
    g.beginPath();
    g.roundRect(196, 34, 120, 34, 17);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);
}

function Part({
  id,
  children,
  interactive,
  onSelect,
  onHover,
}: {
  id: PhonePartId;
  children: React.ReactNode;
  interactive?: boolean;
  onSelect?: (id: PhonePartId) => void;
  onHover?: (id: PhonePartId | null) => void;
}) {
  if (!interactive) return <>{children}</>;
  return (
    <group
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect?.(id);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onHover?.(id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover?.(null);
        document.body.style.cursor = "";
      }}
    >
      {children}
    </group>
  );
}

/** Material that glows electric blue when its part is selected/hovered. */
function useHighlight(material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, on: boolean, soft: boolean) {
  // Three.js materials are mutated imperatively inside the frame loop (outside
  // React render), which is the intended R3F pattern.
  useFrame((state, dt) => {
    // Selected parts breathe gently so the highlight reads as "live".
    const pulse = on ? 0.42 + Math.sin(state.clock.elapsedTime * 3.2) * 0.14 : 0;
    const target = on ? pulse : soft ? 0.22 : 0;
    material.emissive.copy(ELECTRIC);
    // eslint-disable-next-line react-hooks/immutability
    material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity, target, 10, dt);
  });
}

export function PhoneModel({ explode, selected = null, hovered = null, interactive = false, onSelect, onHover, sheen = false, labelEls }: Props) {
  const screenTex = useScreenTexture();
  const sheenTex = useSheenTexture();
  const anchors = useRef<Record<string, THREE.Object3D | null>>({});
  const sheenMat = useRef<THREE.MeshBasicMaterial>(null);


  const screenRef = useRef<THREE.Group>(null);
  const batteryRef = useRef<THREE.Group>(null);
  const boardRef = useRef<THREE.Group>(null);
  const cameraRef = useRef<THREE.Group>(null);
  const backRef = useRef<THREE.Group>(null);

  const mats = useMemo(
    () => ({
      frame: new THREE.MeshStandardMaterial({ color: "#a7abb3", metalness: 1, roughness: 0.32 }),
      midplate: new THREE.MeshStandardMaterial({ color: "#141518", metalness: 0.5, roughness: 0.6 }),
      screen: new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        map: screenTex ?? undefined,
        roughness: 0.22,
        metalness: 0,
        clearcoat: 0.5,
        clearcoatRoughness: 0.18,
        emissiveMap: screenTex ?? undefined,
      }),
      bezel: new THREE.MeshStandardMaterial({ color: "#050506", roughness: 0.3 }),
      battery: new THREE.MeshStandardMaterial({ color: "#26282d", metalness: 0.4, roughness: 0.55 }),
      batteryLabel: new THREE.MeshStandardMaterial({ color: "#3a3d44", roughness: 0.7 }),
      board: new THREE.MeshStandardMaterial({ color: "#101a16", metalness: 0.3, roughness: 0.6 }),
      chip: new THREE.MeshStandardMaterial({ color: "#1b1c20", metalness: 0.7, roughness: 0.35 }),
      back: new THREE.MeshPhysicalMaterial({ color: "#3b3e45", metalness: 0.55, roughness: 0.42, clearcoat: 0.6 }),
      cameraPlate: new THREE.MeshPhysicalMaterial({ color: "#2b2d33", metalness: 0.8, roughness: 0.25, clearcoat: 1 }),
      lens: new THREE.MeshPhysicalMaterial({ color: "#05070c", metalness: 0.2, roughness: 0.05, clearcoat: 1 }),
      lensRing: new THREE.MeshStandardMaterial({ color: "#c2c5cc", metalness: 1, roughness: 0.25 }),
      port: new THREE.MeshStandardMaterial({ color: "#0a0a0b", roughness: 0.6 }),
      grille: new THREE.MeshStandardMaterial({ color: "#060607", roughness: 0.8 }),
    }),
    [screenTex],
  );

  const isOn = (id: PhonePartId) => selected === id || hovered === id;
  useHighlight(mats.screen, isOn("screen"), false);
  useHighlight(mats.battery, isOn("battery"), false);
  useHighlight(mats.board, isOn("motherboard"), false);
  useHighlight(mats.cameraPlate, isOn("camera"), false);
  useHighlight(mats.back, isOn("back_panel"), false);
  useHighlight(mats.port, isOn("charging_port"), false);
  useHighlight(mats.grille, isOn("speaker"), false);

  // Screen glow independent of highlight: keep the wallpaper visible.
  useFrame(() => {
    if (!selected && !hovered) {
      mats.screen.emissive.set("#ffffff");
      // eslint-disable-next-line react-hooks/immutability
      mats.screen.emissiveIntensity = 0.55;
    }
  });

  // Imperative per-frame writes (label positions via refs) run outside React
  // render by design; the compiler can't see that through the ref prop.
  // eslint-disable-next-line react-hooks/immutability
  useFrame((state, dt) => {
    const e = explode.current ?? 0;
    const sheenMap = sheenMat.current?.map;
    if (sheenMap) {
      // Sweep every ~6s, resting between passes.
      const t = (state.clock.elapsedTime % 6) / 6;
      sheenMap.offset.x = t < 0.35 ? -0.75 + (t / 0.35) * 1.5 : 0.75;
    }
    if (labelEls?.current) {
      const o = THREE.MathUtils.clamp((e - 0.45) / 0.3, 0, 1);
      const { width, height } = state.size;
      for (const [key, anchor] of Object.entries(anchors.current)) {
        const el = labelEls.current[key];
        if (!el || !anchor) continue;
        const tmp = anchor.getWorldPosition(SCRATCH).project(state.camera);
        // eslint-disable-next-line react-hooks/immutability
        el.style.opacity = String(o);
        el.style.transform = `translate3d(${((tmp.x + 1) / 2) * width}px, ${((1 - tmp.y) / 2) * height}px, 0) translate(-50%, -50%)`;
      }
    }
    const set = (ref: RefObject<THREE.Group | null>, z: number, x = 0, y = 0) => {
      const g = ref.current;
      if (!g) return;
      g.position.z = THREE.MathUtils.damp(g.position.z, z * e, 8, dt);
      g.position.x = THREE.MathUtils.damp(g.position.x, x * e, 8, dt);
      g.position.y = THREE.MathUtils.damp(g.position.y, y * e, 8, dt);
    };
    set(screenRef, 1.7, 0.08);
    set(batteryRef, 0.75, 0.04, -0.12);
    set(boardRef, -0.6, -0.04, 0.18);
    set(cameraRef, -1.1, -0.08, 0.12);
    set(backRef, -1.7, -0.08);
  });

  const lensPositions: [number, number][] = [
    [-0.12, 0.12],
    [0.12, 0.0],
    [-0.12, -0.12],
  ];

  return (
    <group>
      {/* Frame (titanium band) */}
      <RoundedBox args={[W, H, D]} radius={R} smoothness={6} material={mats.frame} />
      {/* Dark midplate faces so only the titanium rim reads as metal when opened */}
      {[1, -1].map((side) => (
        <RoundedBox
          key={side}
          args={[W - 0.12, H - 0.12, 0.004]}
          radius={R - 0.06}
          smoothness={4}
          position={[0, 0, side * (D / 2 + 0.001)]}
          material={mats.midplate}
        />
      ))}

      {/* Charging port + speaker grille on the bottom edge (part of the frame) */}
      <Part id="charging_port" interactive={interactive} onSelect={onSelect} onHover={onHover}>
        <RoundedBox args={[0.22, 0.04, 0.06]} radius={0.018} position={[0, -H / 2 + 0.005, 0]} material={mats.port} />
      </Part>
      <Part id="speaker" interactive={interactive} onSelect={onSelect} onHover={onHover}>
        <group position={[0.36, -H / 2 + 0.004, 0]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[i * 0.05 - 0.1, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.grille}>
              <cylinderGeometry args={[0.012, 0.012, 0.03, 10]} />
            </mesh>
          ))}
        </group>
      </Part>

      {/* Screen (front glass + display) */}
      <group ref={screenRef}>
        {labelEls && (
          <object3D
            ref={(o) => {
              anchors.current["screen"] = o;
            }}
            position={PART_LABELS.find((l) => l.key === "screen")!.position}
          />
        )}
        <Part id="screen" interactive={interactive} onSelect={onSelect} onHover={onHover}>
          <RoundedBox args={[W - 0.03, H - 0.03, 0.02]} radius={R - 0.02} smoothness={6} position={[0, 0, D / 2 + 0.002]} material={mats.bezel} />
          <mesh position={[0, 0, D / 2 + 0.0135]} material={mats.screen}>
            <planeGeometry args={[W - 0.12, H - 0.12]} />
          </mesh>
          {sheen && sheenTex && (
            <mesh position={[0, 0, D / 2 + 0.015]}>
              <planeGeometry args={[W - 0.12, H - 0.12]} />
              <meshBasicMaterial ref={sheenMat} map={sheenTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.5} />
            </mesh>
          )}
        </Part>
      </group>

      {/* Battery */}
      <group ref={batteryRef}>
        {labelEls && (
          <object3D
            ref={(o) => {
              anchors.current["battery"] = o;
            }}
            position={PART_LABELS.find((l) => l.key === "battery")!.position}
          />
        )}
        <Part id="battery" interactive={interactive} onSelect={onSelect} onHover={onHover}>
          <RoundedBox args={[1.08, 1.7, 0.05]} radius={0.04} position={[0, -0.45, 0.02]} material={mats.battery} />
          <mesh position={[0, -0.45, 0.047]} material={mats.batteryLabel}>
            <planeGeometry args={[0.7, 0.24]} />
          </mesh>
        </Part>
      </group>

      {/* Logic board */}
      <group ref={boardRef}>
        {labelEls && (
          <object3D
            ref={(o) => {
              anchors.current["board"] = o;
            }}
            position={PART_LABELS.find((l) => l.key === "board")!.position}
          />
        )}
        <Part id="motherboard" interactive={interactive} onSelect={onSelect} onHover={onHover}>
          <RoundedBox args={[1.2, 0.95, 0.03]} radius={0.03} position={[0, 0.95, -0.02]} material={mats.board} />
          {[
            [-0.3, 1.05, 0.22, 0.22],
            [0.18, 1.08, 0.3, 0.18],
            [0.25, 0.78, 0.16, 0.16],
            [-0.28, 0.75, 0.14, 0.1],
          ].map(([x, y, w, h], i) => (
            <mesh key={i} position={[x, y, 0.0]} material={mats.chip}>
              <boxGeometry args={[w, h, 0.02]} />
            </mesh>
          ))}
        </Part>
      </group>

      {/* Camera module (rear, top-left) */}
      <group ref={cameraRef}>
        {labelEls && (
          <object3D
            ref={(o) => {
              anchors.current["camera"] = o;
            }}
            position={PART_LABELS.find((l) => l.key === "camera")!.position}
          />
        )}
        <Part id="camera" interactive={interactive} onSelect={onSelect} onHover={onHover}>
          <group position={[-0.36, 1.08, -D / 2 - 0.03]}>
            <RoundedBox args={[0.6, 0.6, 0.05]} radius={0.12} smoothness={5} material={mats.cameraPlate} />
            {lensPositions.map(([x, y], i) => (
              <group key={i} position={[x, y, -0.035]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh material={mats.lensRing}>
                  <cylinderGeometry args={[0.1, 0.1, 0.04, 32]} />
                </mesh>
                <mesh position={[0, -0.021, 0]} material={mats.lens}>
                  <cylinderGeometry args={[0.075, 0.075, 0.01, 32]} />
                </mesh>
              </group>
            ))}
          </group>
        </Part>
      </group>

      {/* Back glass */}
      <group ref={backRef}>
        {labelEls && (
          <object3D
            ref={(o) => {
              anchors.current["back"] = o;
            }}
            position={PART_LABELS.find((l) => l.key === "back")!.position}
          />
        )}
        <Part id="back_panel" interactive={interactive} onSelect={onSelect} onHover={onHover}>
          <RoundedBox args={[W - 0.03, H - 0.03, 0.02]} radius={R - 0.02} smoothness={6} position={[0, 0, -D / 2 - 0.002]} material={mats.back} />
        </Part>
      </group>
    </group>
  );
}

