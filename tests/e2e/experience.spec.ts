import { expect, test } from "@playwright/test";
import { admin, createTestUser, deleteTestUser, noisePng, resetRateLimits, signIn } from "./helpers";

const ignorable = /Download the React DevTools|WebGL|GPU stall|THREE\.WebGLRenderer/;

test.describe("3D and motion fallbacks", () => {
  test("without WebGL the static illustration and 2D damage selector are used", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !ignorable.test(m.text()) && errors.push(m.text()));
    // Simulate a browser without WebGL.
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      const patched = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
      };
      HTMLCanvasElement.prototype.getContext = patched as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.goto("/");
    await expect(page.getByRole("img", { name: /Exploded view of a smartphone/ })).toBeVisible();
    await page.locator("#explore-title").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(page.locator("canvas")).toHaveCount(0);
    const group = page.getByRole("group", { name: "Select the damaged part" });
    await expect(group).toBeVisible();
    await group.getByRole("button", { name: /Battery:/ }).click();
    await expect(page.getByRole("heading", { name: "Battery", level: 3 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Battery Replacement" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("with reduced motion, content is visible without waiting for reveals", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const step = page.locator("#process-title");
    await step.scrollIntoViewIfNeeded();
    const opacity = await page.locator("[data-reveal]").first().evaluate((el) => getComputedStyle(el).opacity);
    expect(opacity).toBe("1");
  });

  test("scroll reveals play once sections enter the viewport", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    // Let hydration and the hero's scroll pinning (which inserts spacing) settle first.
    await page.waitForFunction(() => document.documentElement.classList.contains("reveal-ready"));
    await page.waitForTimeout(800);
    const item = page.locator("ol li[data-reveal]").first();
    await item.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(item).toHaveClass(/is-visible/);
    await expect.poll(() => item.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    // Below-the-fold content further down has not been revealed early.
    const farBelow = page.locator("#faq-title").locator("xpath=ancestor::*[@data-reveal][1]");
    expect((await farBelow.getAttribute("class")) ?? "").not.toMatch(/is-visible/);
  });
});

test.describe("navigation", () => {
  test("desktop Repairs dropdown lists services from the database", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop navigation only");
    await page.goto("/");
    await page.getByRole("button", { name: "Repairs" }).hover();
    const item = page.getByRole("link", { name: /Battery Replacement/ }).first();
    await expect(item).toBeVisible();
    await item.click();
    await expect(page).toHaveURL(/\/services\/battery-replacement$/);
    await expect(page.getByRole("heading", { level: 1, name: "Battery Replacement" })).toBeVisible();
  });

  test("every internal link on the public pages resolves", async ({ page, request }) => {
    test.setTimeout(120_000);
    const seen = new Set<string>();
    for (const path of ["/", "/services", "/contact", "/about"]) {
      await page.goto(path);
      const hrefs = await page.locator("a[href^='/']").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
      hrefs.forEach((h) => seen.add(h.split("#")[0]));
    }
    const broken: string[] = [];
    for (const href of seen) {
      if (!href || href.startsWith("/api/")) continue;
      const res = await request.get(href, { maxRedirects: 5 });
      if (res.status() >= 400) broken.push(`${href} → ${res.status()}`);
    }
    expect(broken).toEqual([]);
    expect(seen.size).toBeGreaterThan(20);
  });
});

test.describe("security regressions", () => {
  test("login ignores off-site 'next' redirects", async ({ page }) => {
    const u = await createTestUser("customer");
    try {
      await resetRateLimits();
      await page.goto("/login?next=/%5Cevil.example");
      await page.getByLabel("Email").fill(u.email);
      await page.getByLabel("Password").fill(u.password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL(/\/account/);
      expect(new URL(page.url()).host).toBe(new URL(page.context().pages()[0].url()).host);
      await page.goto("/login?next=//evil.example");
      await expect(page).toHaveURL(/localhost:3000\/account/);
    } finally {
      await deleteTestUser(u.id);
    }
  });
});

test.describe("owner configuration", () => {
  test("logo (over 1 MB), terms and privacy text set in Settings appear on the site", async ({ page, isMobile }) => {
    test.skip(isMobile, "run once");
    test.setTimeout(150_000);
    const owner = await createTestUser("admin", "E2E Owner");
    try {
      await signIn(page, owner.email, owner.password, "/admin");
      await page.goto("/admin/settings");
      await page.getByLabel("Logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: noisePng(820, 820) });
      await page.getByLabel("Terms of service").fill("# Repairs\n\nE2E terms paragraph written by the owner.");
      await page.getByLabel("Privacy notice").fill("E2E privacy paragraph written by the owner.");
      await page.getByRole("button", { name: "Save settings" }).click();
      await expect(page.getByText(/Settings saved/).first()).toBeVisible({ timeout: 30_000 });

      await page.goto("/terms");
      await expect(page.getByRole("heading", { name: "Repairs", level: 2 })).toBeVisible();
      await expect(page.getByText("E2E terms paragraph written by the owner.")).toBeVisible();
      await page.goto("/privacy");
      await expect(page.getByText("E2E privacy paragraph written by the owner.")).toBeVisible();
      const logo = page.locator("header img").first();
      await expect(logo).toBeVisible();
      expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    } finally {
      // Restore placeholders so other tests see the default state.
      await admin().from("business_settings").update({ value: "" }).in("key", ["business.logo_path", "legal.terms", "legal.privacy"]);
      await deleteTestUser(owner.id);
    }
  });
});
