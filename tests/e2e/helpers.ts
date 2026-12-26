import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

/** Reads .env.local for the LOCAL Supabase stack. Refuses non-local URLs. */
function localEnv() {
  const env: Record<string, string> = {};
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2];
    }
  } catch {
    /* fall through to process.env */
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Local Supabase env not found");
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error("E2E user helpers only run against a local Supabase stack");
  return { url, key };
}

export function admin() {
  const { url, key } = localEnv();
  return createClient(url, key, { auth: { persistSession: false } });
}

/**
 * Creates a throwaway confirmed user with a random password (never stored),
 * optionally granting a staff role. Returns credentials for this test only.
 */
export async function createTestUser(role: "customer" | "admin" | "technician", name = `E2E ${role}`) {
  const supabase = admin();
  await resetRateLimits();
  const email = `e2e-${role}-${Date.now()}-${randomBytes(3).toString("hex")}@test.local`;
  const password = randomBytes(18).toString("base64url");
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  if (role === "admin") await supabase.from("administrators").insert({ profile_id: data.user.id, is_owner: true });
  if (role === "technician") await supabase.from("technicians").insert({ profile_id: data.user.id, display_name: name });
  return { id: data.user.id, email, password };
}

export async function deleteTestUser(id: string) {
  await admin().auth.admin.deleteUser(id);
}

/**
 * All tests run from 127.0.0.1, so the app's (real) rate limits would trip
 * across a full run. Clear the local rate-limit table between steps.
 */
export async function resetRateLimits() {
  await admin().from("rate_limits").delete().gte("hits", 0);
}

export async function signIn(page: Page, email: string, password: string, next = "/account") {
  await resetRateLimits();
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => u.pathname.startsWith(next));
}

/** Builds an uncompressed-noise PNG of roughly `width*height*3` bytes (for upload-size tests). */
export function noisePng(width: number, height: number): Buffer {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const zlib = require("node:zlib") as typeof import("node:zlib");
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let i = 0; i < raw.length; i++) raw[i] = i % (width * 3 + 1) === 0 ? 0 : (Math.random() * 256) | 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 0 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
