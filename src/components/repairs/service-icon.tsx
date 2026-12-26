import {
  BatteryCharging,
  Camera,
  Cpu,
  Droplets,
  Ear,
  Fingerprint,
  HardDrive,
  Layers,
  Mic,
  PlugZap,
  Power,
  ScanFace,
  Settings,
  Signal,
  Smartphone,
  Volume1,
  Volume2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Maps the icon name stored on each repair service to a Lucide icon. */
const ICONS: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  "battery-charging": BatteryCharging,
  "plug-zap": PlugZap,
  camera: Camera,
  layers: Layers,
  "volume-2": Volume2,
  mic: Mic,
  ear: Ear,
  droplets: Droplets,
  cpu: Cpu,
  signal: Signal,
  power: Power,
  "volume-1": Volume1,
  fingerprint: Fingerprint,
  "scan-face": ScanFace,
  settings: Settings,
  "hard-drive": HardDrive,
};

/** Rounded icon tile that animates when its parent `.group` is hovered/focused. */
export function ServiceIcon({ name, className, size = "md" }: { name: string | null; className?: string; size?: "sm" | "md" }) {
  const Icon = (name && ICONS[name]) || Wrench;
  return (
    <span
      aria-hidden
      className={cn(
        "icon-tile inline-flex shrink-0 items-center justify-center rounded-xl border border-graphite-700 bg-graphite-900 text-titanium-200",
        size === "md" ? "size-11" : "size-9",
        className,
      )}
    >
      <Icon className={size === "md" ? "size-5" : "size-[1.1rem]"} strokeWidth={1.6} />
    </span>
  );
}
