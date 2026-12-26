import { expect, test } from "@playwright/test";

/** Owner-supplied business details (migration 0012) appear consistently across the site. */
const PHONE_DISPLAY = "+91 70905 20418";
const TEL = "tel:+917090520418";
const MAPS = "https://share.google/QIucv3ZOx8I07AzaR";
const ADDRESS = "No. 45/1, Bannur Road, opposite Teresian College";

test("contact page shows the verified address, phone, hours and directions", async ({ page }) => {
  await page.goto("/contact");
  const visit = page.locator("section[aria-labelledby='visit-title']");
  await expect(visit.getByText(ADDRESS).first()).toBeVisible();
  await expect(visit.getByRole("link", { name: PHONE_DISPLAY })).toHaveAttribute("href", TEL);
  await expect(visit.getByText("Monday–Sunday, 9 AM–10 PM")).toBeVisible();
  await expect(visit.getByRole("link", { name: /Get directions/ })).toHaveAttribute("href", MAPS);
  await expect(visit.getByRole("link", { name: /Call the shop/ })).toHaveAttribute("href", TEL);
  // Not supplied → still shown as unpublished, never invented.
  await expect(visit.getByText("Not yet published")).toHaveCount(1); // email
  await expect(visit.getByRole("button", { name: /WhatsApp unavailable/ })).toBeDisabled();
});

test("footer and home page carry the same details", async ({ page, isMobile }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: PHONE_DISPLAY })).toHaveAttribute("href", TEL);
  await expect(footer.getByText("Monday–Sunday, 9 AM–10 PM")).toBeVisible();
  await expect(footer.getByRole("link", { name: "Get directions" })).toHaveAttribute("href", MAPS);
  await expect(page.getByRole("link", { name: /Call the shop/ }).first()).toHaveAttribute("href", TEL);
  if (isMobile) {
    await expect(page.getByRole("link", { name: "Call the shop" }).last()).toBeVisible();
  }
});

test("structured data lists the verified phone, address and daily hours", async ({ page }) => {
  await page.goto("/");
  const json = await page.locator('script[type="application/ld+json"]').first().textContent();
  const data = JSON.parse(json!);
  expect(data.telephone).toBe("+917090520418");
  expect(data.address.streetAddress).toContain("Bannur Road");
  expect(data.hasMap).toBe(MAPS);
  expect(data.openingHoursSpecification).toHaveLength(7);
  expect(data.email).toBeUndefined();
});
