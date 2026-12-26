#!/usr/bin/env node
/**
 * Grant a staff role to an EXISTING user (they must have signed up first).
 *
 *   npm run admin:grant -- --email owner@example.com --role owner
 *   npm run admin:grant -- --email tech@example.com --role technician --name "Ravi"
 *   npm run admin:grant -- --email someone@example.com --role revoke
 *
 * Roles: owner (admin who can manage other admins) | admin | technician | revoke
 * Uses SUPABASE_SECRET_KEY from the environment. Run on a trusted machine only.
 */
import { createClient } from "@supabase/supabase-js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith("--")) acc.push([cur.slice(2), arr[i + 1]?.startsWith("--") ? true : (arr[i + 1] ?? true)]);
    return acc;
  }, []),
);

const { email, role, name } = args;
if (!email || !["owner", "admin", "technician", "revoke"].includes(role)) {
  console.error("Usage: --email <email> --role owner|admin|technician|revoke [--name <display name>]");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (see .env.example).");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function findUser(target) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target.toLowerCase());
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

const user = await findUser(email);
if (!user) {
  console.error(`No user with email ${email}. Ask them to create an account first.`);
  process.exit(1);
}
if (role !== "revoke" && !user.email_confirmed_at && !args.force) {
  console.error(`${email} has not confirmed their email address yet. Ask them to confirm it (or pass --force if you are certain who owns this account).`);
  process.exit(1);
}

if (role === "revoke") {
  await supabase.from("administrators").delete().eq("profile_id", user.id);
  await supabase.from("technicians").update({ is_active: false }).eq("profile_id", user.id);
  console.log(`Revoked staff access for ${email}.`);
} else if (role === "technician") {
  const { error } = await supabase
    .from("technicians")
    .upsert({ profile_id: user.id, display_name: typeof name === "string" ? name : email.split("@")[0], is_active: true }, { onConflict: "profile_id" });
  if (error) throw error;
  console.log(`${email} is now a technician.`);
} else {
  const { error } = await supabase
    .from("administrators")
    .upsert({ profile_id: user.id, is_owner: role === "owner", is_active: true }, { onConflict: "profile_id" });
  if (error) throw error;
  console.log(`${email} is now an ${role === "owner" ? "owner (admin)" : "admin"}.`);
}
