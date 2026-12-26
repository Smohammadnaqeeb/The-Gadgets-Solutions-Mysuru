#!/usr/bin/env node
// =============================================================================
// Provision the two demo accounts through the official Supabase Auth Admin API.
//
//   * ADMIN_EMAIL  (must already exist and already be an active owner): gets a
//     freshly generated password. It is never created here; staff roles are
//     granted only by scripts/production/bootstrap-owner.sql or Admin → Team.
//   * DEMO_EMAIL   normal customer: created already confirmed (or, if it exists,
//     gets a new password). Refuses if that account holds ANY staff role.
//
// Both passwords are generated here (never typed, never committed) and written
// to a chmod-600 file OUTSIDE the repository. Each is verified by a real
// password sign-in before the script reports success.
//
// Usage (paste the production *secret* key when prompted by `read`; it is not
// echoed and does not land in shell history):
//   read -rs SUPABASE_SECRET_KEY && export SUPABASE_SECRET_KEY
//   SUPABASE_URL=https://<ref>.supabase.co node scripts/production/provision-demo-accounts.mjs
//   unset SUPABASE_SECRET_KEY
// Optional: ADMIN_EMAIL, DEMO_EMAIL, OUT (credentials file path).
// =============================================================================
import { createClient } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";
import { writeFileSync, chmodSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? "s.md.naqeeb@gmail.com").toLowerCase();
const DEMO_EMAIL = (process.env.DEMO_EMAIL ?? "s.md.naqeeb+demo@gmail.com").toLowerCase();
const OUT = resolve(process.env.OUT ?? join(homedir(), "gadgets-demo-credentials.txt"));

function fail(msg) {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

if (!url || !(/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url) || url === "http://127.0.0.1:54321")) fail("Set SUPABASE_URL to the production https://<ref>.supabase.co URL.");
if (!key || key.startsWith("sb_publishable_")) fail("Set SUPABASE_SECRET_KEY to the production SECRET key (not the publishable key).");
if (ADMIN_EMAIL === DEMO_EMAIL) fail("ADMIN_EMAIL and DEMO_EMAIL must differ.");
const repoRoot = realpathSync(resolve(import.meta.dirname, "../.."));
if (OUT.startsWith(repoRoot + "/")) fail(`OUT must be outside the repository (${repoRoot}).`);

/** 24 chars from an unambiguous alphabet, guaranteed upper/lower/digit/symbol. */
function generatePassword() {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#%^*-_=+"];
  const all = sets.join("");
  const chars = sets.map((s) => s[randomInt(s.length)]);
  while (chars.length < 24) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, key, opts);

async function findUser(email) {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) fail(`listUsers failed: ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit;
    if (data.users.length < 1000) return null;
  }
}

async function staffRow(userId) {
  const { data, error } = await admin.from("administrators").select("is_owner, is_active").eq("profile_id", userId).maybeSingle();
  if (error) fail(`administrators lookup failed: ${error.message}`);
  return data;
}

async function verifySignIn(email, password) {
  const c = createClient(url, key, opts);
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error || !data.session) fail(`Sign-in check failed for ${email}: ${error?.code ?? "no session"} ${error?.message ?? ""}`);
  await c.auth.signOut({ scope: "local" });
}

console.log(`Target: ${url}`);

// --- Admin -------------------------------------------------------------------
const adminUser = await findUser(ADMIN_EMAIL);
if (!adminUser) fail(`${ADMIN_EMAIL} does not exist in this project.`);
if (!adminUser.email_confirmed_at) fail(`${ADMIN_EMAIL} is not email-confirmed.`);
const adminRole = await staffRow(adminUser.id);
if (!adminRole?.is_owner || !adminRole?.is_active) fail(`${ADMIN_EMAIL} is not an active owner; run bootstrap-owner.sql first.`);
const adminPassword = generatePassword();
{
  const { error } = await admin.auth.admin.updateUserById(adminUser.id, { password: adminPassword });
  if (error) fail(`Setting the admin password failed: ${error.code ?? ""} ${error.message}`);
}
console.log(`✓ ${ADMIN_EMAIL}: password set (owner, active)`);

// --- Demo customer -----------------------------------------------------------
const demoPassword = generatePassword();
let demoUser = await findUser(DEMO_EMAIL);
if (demoUser) {
  if (await staffRow(demoUser.id)) fail(`${DEMO_EMAIL} holds a staff role; refusing to use it as the customer demo account.`);
  const { error } = await admin.auth.admin.updateUserById(demoUser.id, { password: demoPassword, email_confirm: true });
  if (error) fail(`Updating ${DEMO_EMAIL} failed: ${error.code ?? ""} ${error.message}`);
  console.log(`✓ ${DEMO_EMAIL}: existed; password reset`);
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: demoPassword,
    email_confirm: true,
    user_metadata: { full_name: "Demo Customer" },
  });
  if (error) fail(`Creating ${DEMO_EMAIL} failed: ${error.code ?? ""} ${error.message}`);
  demoUser = data.user;
  console.log(`✓ ${DEMO_EMAIL}: created (confirmed, customer)`);
}
{
  const { data: profile, error } = await admin.from("profiles").select("id").eq("id", demoUser.id).maybeSingle();
  if (error || !profile) fail(`No profile row for ${DEMO_EMAIL}; the on_auth_user_created trigger did not run.`);
}

// --- Verify both with real password sign-ins ---------------------------------
await verifySignIn(ADMIN_EMAIL, adminPassword);
await verifySignIn(DEMO_EMAIL, demoPassword);
console.log("✓ Both accounts sign in with their new passwords");

writeFileSync(
  OUT,
  [
    `# Gadgets Solutions demo credentials — generated ${new Date().toISOString()}`,
    `# Target: ${url}. Keep private; delete after storing in a password manager.`,
    ``,
    `ADMIN (owner)   ${ADMIN_EMAIL}`,
    `password        ${adminPassword}`,
    ``,
    `CUSTOMER        ${DEMO_EMAIL}`,
    `password        ${demoPassword}`,
    ``,
  ].join("\n"),
  { mode: 0o600 },
);
chmodSync(OUT, 0o600);
console.log(`✓ Credentials written to ${OUT} (mode 600). Passwords are not printed here.`);
