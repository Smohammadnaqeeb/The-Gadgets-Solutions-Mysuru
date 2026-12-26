/**
 * Phone normalisation — mirrors public.normalize_phone() in
 * supabase/migrations/20261226000001_foundations.sql. Keep them in sync.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  const digits = (input ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

/** Indian mobile numbers start with 6–9 after the country code. */
export function isValidIndianMobile(input: string | null | undefined): boolean {
  const n = normalizePhone(input);
  return Boolean(n && /^\+91[6-9]\d{9}$/.test(n));
}

/** "+919876543210" → "+91 98765 43210" */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = e164.match(/^\+91(\d{5})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}
