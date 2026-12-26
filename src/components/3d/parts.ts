import type { Database } from "@/types/database";

export type DeviceComponent = Database["public"]["Enums"]["device_component"];

/** Selectable phone parts, shared by the 3D model and the SVG fallback. */
export const PHONE_PARTS = [
  { id: "screen", label: "Screen", component: "screen", side: "front", hint: "Cracks, lines, touch problems" },
  { id: "battery", label: "Battery", component: "battery", side: "inside", hint: "Drain, swelling, shutdowns" },
  { id: "camera", label: "Camera", component: "camera", side: "back", hint: "Blur, cracked lens, black camera" },
  { id: "charging_port", label: "Charging port", component: "charging_port", side: "bottom", hint: "Loose cable, not charging" },
  { id: "speaker", label: "Speaker", component: "speaker", side: "bottom", hint: "No sound, crackling" },
  { id: "back_panel", label: "Back glass", component: "back_panel", side: "back", hint: "Cracked rear glass" },
  { id: "motherboard", label: "Logic board", component: "motherboard", side: "inside", hint: "No power, boot loops" },
] as const satisfies readonly { id: string; label: string; component: DeviceComponent; side: string; hint: string }[];

export type PhonePartId = (typeof PHONE_PARTS)[number]["id"];

export function partById(id: PhonePartId) {
  return PHONE_PARTS.find((p) => p.id === id)!;
}
