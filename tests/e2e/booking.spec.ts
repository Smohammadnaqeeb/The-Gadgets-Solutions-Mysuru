import { expect, test } from "@playwright/test";
import { resetRateLimits } from "./helpers";

/** Unique valid Indian mobile per run so duplicate protection doesn't interfere. */
function testPhone() {
  return `9${String(Date.now()).slice(-9)}`;
}

function tomorrowIST() {
  const d = new Date(Date.now() + 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

test.describe("booking flow", () => {
  test("guest can book a repair and track it", async ({ page }) => {
    const phone = testPhone();
    await resetRateLimits();
    await page.goto("/booking?service=battery-replacement");

    // Step 1: phone
    await page.getByLabel("Brand").selectOption({ label: "Samsung" });
    await page.getByLabel("Model").selectOption({ label: "Galaxy A55" });
    await expect(page.getByLabel("What needs fixing?")).toHaveValue(/.+/);
    await expect(page.locator("aside").getByText("Indicative price")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 2: problem
    await page.getByLabel("Describe the problem").fill("E2E TEST: battery drains by afternoon");
    await expect(page.getByLabel(/Doorstep pickup/)).toBeDisabled();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 3: schedule
    await page.getByLabel("Preferred date").fill(tomorrowIST());
    await page.getByText("12:00 PM – 2:00 PM").click();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 4: contact (validation first)
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Enter your name")).toBeVisible();
    await page.getByLabel("Your name").fill("E2E Test Customer");
    await page.getByLabel("Mobile number").fill(phone);
    await page.getByLabel(/I agree that the shop may contact me/).check();
    await page.getByRole("button", { name: "Continue" }).click();

    // Step 5: review + submit
    await expect(page.getByText("Galaxy A55").first()).toBeVisible();
    await page.getByRole("button", { name: "Confirm booking" }).click();

    await expect(page).toHaveURL(/\/booking\/confirmed\?ref=/);
    const reference = (await page.locator("p.select-all").textContent())!.trim();
    expect(reference).toMatch(/^TGS-\d{4}-[2-9A-Z]{6}$/);

    // Track with the right phone
    await page.goto("/track");
    await page.getByLabel("Booking or repair reference").fill(reference);
    await page.getByLabel("Mobile number").fill(phone);
    await page.getByRole("button", { name: "Track repair" }).click();
    await expect(page.getByText("Booking received", { exact: false }).first()).toBeVisible();

    // Wrong phone reveals nothing
    await page.getByLabel("Mobile number").fill("9000000009");
    await page.getByRole("button", { name: "Track repair" }).click();
    await expect(page.getByText(/couldn't find a repair/i)).toBeVisible();
  });

  test("booking requires a valid mobile number", async ({ page }) => {
    await page.goto("/booking");
    await page.getByRole("checkbox", { name: "My phone isn't listed" }).check();
    await page.getByLabel("Your phone model").fill("Nokia 3310");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Describe the problem").fill("Will not switch on");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Preferred date").fill(tomorrowIST());
    await page.getByText("10:00 AM – 12:00 PM").click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Your name").fill("E2E Tester");
    await page.getByLabel("Mobile number").fill("12345");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Enter a valid 10-digit mobile number")).toBeVisible();
  });
});
