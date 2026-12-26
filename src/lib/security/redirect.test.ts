import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it.each(["/account", "/admin/repairs?status=x", "/reset-password", "/%0d"])("allows same-site path %s", (p) =>
    expect(safeRedirectPath(p)).toBe(p),
  );

  it.each([["https://evil.com"], ["//evil.com"], ["/\\evil.com"], ["javascript:alert(1)"], [""], ["/a\\b"], ["/\nx"], [null], [42]])(
    "rejects %s",
    (p) => expect(safeRedirectPath(p, "/fallback")).toBe("/fallback"),
  );
});
