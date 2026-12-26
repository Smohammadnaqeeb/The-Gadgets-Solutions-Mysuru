import { expect, test } from "@playwright/test";
import { admin, createTestUser, deleteTestUser, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test.describe("access control", () => {
  test("signed-out visitors are redirected away from /admin and /account", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
  });

  test("a customer cannot open the dashboard", async ({ page }) => {
    const u = await createTestUser("customer");
    try {
      await signIn(page, u.email, u.password);
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/account\?denied=1/);
      await expect(page.getByText("That area is for shop staff only.")).toBeVisible();
    } finally {
      await deleteTestUser(u.id);
    }
  });
});

test.describe("repair workflow (admin)", () => {
  test("admin checks in a booking, quotes, invoices, takes payment and issues a warranty", async ({ page }) => {
    test.setTimeout(180_000);
    const u = await createTestUser("admin", "E2E Admin");
    const db = admin();
    // A fresh booking to work on.
    const { data: model } = await db.from("phone_models").select("id").eq("slug", "pixel-8a").single();
    const { data: svc } = await db.from("repair_services").select("id").eq("slug", "speaker-repair").single();
    const phone = `8${String(Date.now()).slice(-9)}`;
    const { data: created } = await db.rpc("create_booking", {
      p: {
        idempotency_key: crypto.randomUUID(),
        full_name: "E2E Workflow Customer",
        phone,
        model_id: model!.id,
        service_id: svc!.id,
        issue_description: "E2E: crackling speaker",
        preferred_date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + 86_400_000)),
        preferred_slot: "slot-1",
      },
    });
    const bookingId = (created as { booking_id: string }).booking_id;
    const reference = (created as { reference: string }).reference;

    try {
      await signIn(page, u.email, u.password, "/admin");
      await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

      // Booking → repair job
      await page.goto(`/admin/bookings/${bookingId}`);
      await page.getByRole("button", { name: "Confirm booking" }).click();
      await expect(page.getByText("Booking confirmed.").first()).toBeVisible();
      await page.getByRole("button", { name: "Create repair job" }).click();
      await page.waitForURL(/\/admin\/repairs\//);

      // Progress + customer-visible note
      await page.getByLabel("Status").selectOption({ label: "Diagnosis in progress" });
      await page.getByLabel(/Message to customer/).fill("Speaker mesh inspected");
      await page.getByRole("button", { name: "Update progress" }).click();
      await expect(page.getByText("Repair updated.").first()).toBeVisible();

      // Quotation
      await page.getByRole("button", { name: "New quotation" }).click();
      await expect(page.getByText("Draft quotation created.").first()).toBeVisible();
      await page.getByLabel("Line description").fill("Loudspeaker replacement");
      await page.getByLabel("Quotation line price in rupees").fill("1200");
      await page.getByRole("button", { name: "Add line" }).click();
      await expect(page.getByText("₹1,200").first()).toBeVisible();
      await page.getByRole("button", { name: "Send to customer" }).click();
      await expect(page.getByText(/Quotation sent\. The customer/).first()).toBeVisible();

      // Customer-side tracking now shows the quotation and the shared note
      const res = await page.request.post("/api/track", { data: { reference, phone } });
      const body = await res.json();
      expect(body.result.status).toBe("awaiting_approval");
      expect(body.result.quotation.total_paise).toBe(120000);
      expect(JSON.stringify(body.result.history)).toContain("Speaker mesh inspected");

      // Record approval by phone → invoice → payment
      await page.reload();
      await page.getByRole("button", { name: "Record approval" }).click();
      await expect(page.getByText("Approval recorded.").first()).toBeVisible();
      await page.reload();
      await page.getByRole("button", { name: /Create invoice from/ }).click();
      await expect(page.getByText(/Draft invoice created/).first()).toBeVisible();
      await page.reload();
      await page.getByRole("button", { name: "Issue invoice" }).click();
      await expect(page.getByText("Invoice issued.").first()).toBeVisible();
      await page.reload();
      await page.getByRole("button", { name: "Record payment" }).click();
      await expect(page.getByText("Payment recorded.").first()).toBeVisible();

      // Complete + warranty
      await page.reload();
      await page.getByLabel("Status").selectOption({ label: "Ready for pickup" });
      await page.getByRole("button", { name: "Update progress" }).click();
      await expect(page.getByText("Repair updated.").first()).toBeVisible();
      await page.reload();
      await page.getByText("Issue warranty").first().click();
      await page.getByLabel("Length (days)").fill("90");
      await page.getByLabel("Coverage").fill("Replaced loudspeaker");
      await page.getByLabel("Terms").fill("Covers defects in the replaced part. Excludes liquid or physical damage after repair.");
      await page.getByRole("button", { name: "Issue warranty" }).click();
      await expect(page.getByText("Warranty issued.").first()).toBeVisible();

      // Payment status and warranty are reflected in the database
      const { data: job } = await db.from("repair_jobs").select("id, payment_status, status").eq("reference", reference).single();
      expect(job!.payment_status).toBe("paid");
      const { data: w } = await db.from("warranties").select("reference").eq("repair_job_id", job!.id).single();
      const verify = await page.request.post("/api/warranty", { data: { reference: w!.reference } });
      expect((await verify.json()).result.status).toBe("active");

      // PDFs render for staff
      const { data: q } = await db.from("quotations").select("id").eq("repair_job_id", job!.id).single();
      const pdf = await page.request.get(`/api/documents/quotation/${q!.id}`);
      expect(pdf.headers()["content-type"]).toBe("application/pdf");
      expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
    } finally {
      await deleteTestUser(u.id);
    }
  });
});
