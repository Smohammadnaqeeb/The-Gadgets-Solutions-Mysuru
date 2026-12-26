import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, signIn } from "./helpers";

const PAGES: [string, string][] = [
  ["/admin", "Overview"],
  ["/admin/bookings", "Bookings"],
  ["/admin/repairs", "Repairs"],
  ["/admin/catalog", "Phones"],
  ["/admin/services", "Services & prices"],
  ["/admin/inventory", "Inventory"],
  ["/admin/customers", "Customers"],
  ["/admin/enquiries", "Enquiries"],
  ["/admin/content", "Reviews & FAQs"],
  ["/admin/gallery", "Gallery"],
  ["/admin/reports", "Reports"],
  ["/admin/team", "Team"],
  ["/admin/settings", "Settings"],
];

test("every dashboard page renders for an admin", async ({ page }) => {
  test.setTimeout(180_000);
  const u = await createTestUser("admin", "E2E Pages Admin");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await signIn(page, u.email, u.password, "/admin");
    for (const [path, heading] of PAGES) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1, name: heading }), path).toBeVisible();
    }
    // Service price matrix
    await page.goto("/admin/services");
    await page.getByRole("link", { name: "Display Replacement" }).click();
    await expect(page.getByRole("heading", { name: "Prices by model" })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await deleteTestUser(u.id);
  }
});

test("admin can set a real price that the public estimator then shows", async ({ page }) => {
  test.setTimeout(120_000);
  const u = await createTestUser("admin", "E2E Price Admin");
  try {
    await signIn(page, u.email, u.password, "/admin");
    await page.goto("/admin/services");
    await page.getByRole("link", { name: "Charging Port Repair" }).click();
    await page.getByRole("link", { name: "Realme" }).click();
    const row = page.locator("form").filter({ hasText: "Narzo 70" });
    await row.getByLabel("Price").fill("777");
    await row.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.").first()).toBeVisible();

    await page.goto("/estimate");
    await page.getByLabel("Brand").selectOption({ label: "Realme" });
    await page.getByLabel("Model").selectOption({ label: "Narzo 70" });
    await page.getByLabel("Problem").selectOption({ label: "Charging Port Repair" });
    await expect(page.getByText("₹777")).toBeVisible();
    // Admin-entered price is real: no demo badge on it.
    await expect(page.getByText("Demo price")).toHaveCount(0);
  } finally {
    await deleteTestUser(u.id);
  }
});
