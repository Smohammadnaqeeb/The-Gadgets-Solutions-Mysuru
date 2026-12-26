import { expect, test } from "@playwright/test";
import { admin, createTestUser, deleteTestUser, resetRateLimits, signIn } from "./helpers";

test.describe("integrations stay off until configured", () => {
  test("assistant, payments and webhook refuse requests", async ({ request }) => {
    const a = await request.post("/api/assistant", { data: { messages: [{ role: "user", content: "hi" }] } });
    expect(a.status()).toBe(503);
    const p = await request.post("/api/payments/order", { data: { invoiceId: crypto.randomUUID() } });
    expect(p.status()).toBe(503);
    const w = await request.post("/api/webhooks/razorpay", { data: "{}", headers: { "x-razorpay-signature": "00" } });
    expect([400, 503]).toContain(w.status());
  });

  test("no assistant button is rendered while disabled", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Open the repair assistant" })).toHaveCount(0);
  });
});

test.describe("tracking security", () => {
  test("internal notes never reach the tracking API, and bad input is rejected", async ({ request }) => {
    const ok = await request.post("/api/track", { data: { reference: "TGS-DEMO-0003", phone: "9000000003" } });
    expect(ok.status()).toBe(200);
    expect(await ok.text()).not.toContain("INTERNAL");
    const bad = await request.post("/api/track", { data: { reference: "x' or 1=1 --", phone: "9000000003" } });
    expect(bad.status()).toBe(400);
  });
});

test.describe("customer account", () => {
  test("register, link a guest booking, approve a quotation online", async ({ page }) => {
    test.setTimeout(150_000);
    const db = admin();
    const phone = `7${String(Date.now()).slice(-9)}`;
    const { data: model } = await db.from("phone_models").select("id").eq("slug", "oneplus-12").single();
    const { data: created } = await db.rpc("create_booking", {
      p: {
        idempotency_key: crypto.randomUUID(),
        full_name: "E2E Account Customer",
        phone,
        model_id: model!.id,
        issue_description: "E2E: guest booking to link",
        preferred_date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + 86_400_000)),
        preferred_slot: "slot-3",
      },
    });
    const { reference, booking_id } = created as { reference: string; booking_id: string };

    // Staff side (direct DB, as admin would): convert and send a quotation.
    const staff = await createTestUser("admin", "E2E Quote Admin");
    const email = `e2e-reg-${Date.now()}@test.local`;
    const password = `Reg-${crypto.randomUUID()}`;
    try {
      await signIn(page, staff.email, staff.password, "/admin");
      await page.goto(`/admin/bookings/${booking_id}`);
      await page.getByRole("button", { name: "Create repair job" }).click();
      await page.waitForURL(/\/admin\/repairs\//);
      await page.getByRole("button", { name: "New quotation" }).click();
      await page.getByLabel("Line description").fill("Inspection and repair");
      await page.getByLabel("Quotation line price in rupees").fill("950");
      await page.getByRole("button", { name: "Add line" }).click();
      await expect(page.getByText("₹950").first()).toBeVisible();
      await page.getByRole("button", { name: "Send to customer" }).click();
      await expect(page.getByText(/Quotation sent\. The customer/).first()).toBeVisible();
      await page.context().clearCookies();

      // Customer registers (local auth has email confirmation off).
      await resetRateLimits();
      await page.goto("/register");
      await page.getByLabel("Your name").fill("E2E Account Customer");
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Create account" }).click();
      await page.waitForURL(/\/account/);
      await expect(page.getByText("No repairs yet")).toBeVisible();

      // Wrong phone can't claim the booking
      await page.getByLabel("Booking reference").fill(reference);
      await page.getByLabel("Mobile used for booking").fill("9000000001");
      await page.getByRole("button", { name: "Link booking" }).click();
      await expect(page.getByText(/No guest booking matches/)).toBeVisible();

      // Correct phone links it
      await page.getByLabel("Mobile used for booking").fill(phone);
      await page.getByRole("button", { name: "Link booking" }).click();
      await expect(page.getByText("Booking linked to your account.")).toBeVisible();
      await page.reload();
      await expect(page.getByText(reference).first()).toBeVisible();

      // Approve the quotation online
      await page.getByRole("button", { name: "Approve quotation" }).click();
      await expect(page.getByText(/Quotation approved/).first()).toBeVisible();
      const { data: q } = await db.from("quotations").select("status, approval_channel, repair_jobs!inner(reference)").eq("repair_jobs.reference", reference).single();
      expect(q!.status).toBe("approved");
      expect(q!.approval_channel).toBe("online");
    } finally {
      await deleteTestUser(staff.id);
      const { data } = await db.auth.admin.listUsers({ perPage: 200 });
      const reg = data.users.find((u) => u.email === email);
      if (reg) await deleteTestUser(reg.id);
    }
  });
});

test.describe("public pages", () => {
  const pages = ["/", "/services", "/services/display-repair", "/devices", "/estimate", "/booking", "/track", "/warranty", "/about", "/our-work", "/reviews", "/contact", "/privacy", "/terms", "/login", "/register"];
  for (const path of pages) {
    test(`renders ${path} without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && !/Download the React DevTools|WebGL|GPU stall/.test(m.text()) && errors.push(m.text()));
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
      // Pages must render real catalogue data, not the "temporarily unavailable" fallback.
      await expect(page.getByText(/temporarily unavailable/i)).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  test("homepage and services show catalogue data from the database", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Samsung/ }).first()).toBeVisible();
    await page.goto("/services");
    await expect(page.getByRole("heading", { name: "Display Replacement" })).toBeVisible();
  });

  test("unknown routes show the 404 page", async ({ page }) => {
    const res = await page.goto("/does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("This page doesn't exist")).toBeVisible();
  });

  test("SEO files are served", async ({ request }) => {
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
    expect(await (await request.get("/sitemap.xml")).text()).toContain("/services/display-repair");
  });

  test("contact form saves an enquiry", async ({ page }) => {
    await page.goto("/contact");
    await page.getByLabel("Your name").fill("E2E Contact");
    await page.getByLabel("Mobile number").fill("9123456789");
    await page.getByLabel("Message").fill("E2E: is the shop open on Sunday?");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText(/your message has been sent/i)).toBeVisible();
  });
});
