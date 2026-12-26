const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** Format integer paise as rupees, e.g. 450000 → "₹4,500". */
export function formatINR(paise: number | bigint | null | undefined): string {
  if (paise === null || paise === undefined) return "—";
  return inr.format(Number(paise) / 100);
}

export function formatPriceRange(min: number | null | undefined, max: number | null | undefined): string {
  if (min === null || min === undefined) return "—";
  if (max && max > min) return `${formatINR(min)} – ${formatINR(max)}`;
  return formatINR(min);
}

/** 45 → "45 min", 90 → "1 hr 30 min", 1440 → "1 day". */
export function formatDuration(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  if (minutes >= 1440) {
    const days = Math.round(minutes / 1440);
    return `${days} day${days > 1 ? "s" : ""}`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr${h > 1 ? "s" : ""}`;
}

/** 90 → "90 days", 365 → "1 year", 0 → "No warranty". */
export function formatWarranty(days: number | null | undefined): string | null {
  if (days === null || days === undefined) return null;
  if (days === 0) return "No warranty";
  if (days % 365 === 0) return `${days / 365} year${days > 365 ? "s" : ""}`;
  if (days % 30 === 0 && days >= 60) return `${days / 30} months`;
  return `${days} days`;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value) : value;
  return dateFmt.format(d);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return dateTimeFmt.format(typeof value === "string" ? new Date(value) : value);
}

/** Today's date in Asia/Kolkata as YYYY-MM-DD. */
export function todayIST(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

/**
 * "Google Pixel" + "Pixel 8" → "Google Pixel 8"; "Apple iPhone" + "iPhone 14"
 * → "Apple iPhone 14"; "OnePlus" + "OnePlus 12" → "OnePlus 12". Collapses a
 * word repeated where brand and model meet (also safe on pre-joined strings).
 */
export function deviceName(brand: string | null | undefined, model?: string | null): string {
  const joined = [brand, model].filter(Boolean).join(" ").trim();
  return joined.replace(/\b(\S+)\s+\1\b/gi, "$1");
}

const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_NAME: Record<string, string> = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday",
};

/** "09:00" → "9 AM", "22:00" → "10 PM", "13:30" → "1:30 PM". */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

/**
 * Groups consecutive days with identical hours:
 * every day 09:00–22:00 → [{ days: "Monday–Sunday", time: "9 AM–10 PM" }].
 */
export function formatOpeningHours(hours: { day: string; open: string; close: string }[] | null | undefined) {
  if (!hours?.length) return [];
  const byDay = new Map(hours.map((h) => [h.day, h]));
  const groups: { from: string; to: string; time: string }[] = [];
  for (const d of DAY_ORDER) {
    const h = byDay.get(d);
    const time = h ? `${formatClock(h.open)}–${formatClock(h.close)}` : "Closed";
    const last = groups[groups.length - 1];
    if (last && last.time === time) last.to = d;
    else groups.push({ from: d, to: d, time });
  }
  return groups.map((g) => ({ days: g.from === g.to ? DAY_NAME[g.from] : `${DAY_NAME[g.from]}–${DAY_NAME[g.to]}`, time: g.time }));
}
