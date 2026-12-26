import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { safeEqualHex, verifyCheckoutSignature, verifyWebhookSignature } from "./razorpay";

const SECRET = "test_secret_not_real";

describe("Razorpay signature verification", () => {
  it("accepts a valid checkout signature", () => {
    const sig = createHmac("sha256", SECRET).update("order_123|pay_456").digest("hex");
    expect(verifyCheckoutSignature("order_123", "pay_456", sig, SECRET)).toBe(true);
  });

  it("rejects a signature for a different payment", () => {
    const sig = createHmac("sha256", SECRET).update("order_123|pay_999").digest("hex");
    expect(verifyCheckoutSignature("order_123", "pay_456", sig, SECRET)).toBe(false);
  });

  it("rejects a signature made with another secret", () => {
    const sig = createHmac("sha256", "attacker").update("order_123|pay_456").digest("hex");
    expect(verifyCheckoutSignature("order_123", "pay_456", sig, SECRET)).toBe(false);
  });

  it("verifies webhook bodies byte-for-byte", () => {
    const body = JSON.stringify({ event: "payment.captured", payload: {} });
    const sig = createHmac("sha256", SECRET).update(body).digest("hex");
    expect(verifyWebhookSignature(body, sig, SECRET)).toBe(true);
    expect(verifyWebhookSignature(body + " ", sig, SECRET)).toBe(false);
  });

  it("rejects malformed signatures without throwing", () => {
    expect(safeEqualHex("abc", "not-hex!")).toBe(false);
    expect(safeEqualHex("ab", "abcd")).toBe(false);
    expect(verifyWebhookSignature("{}", "", SECRET)).toBe(false);
  });
});
