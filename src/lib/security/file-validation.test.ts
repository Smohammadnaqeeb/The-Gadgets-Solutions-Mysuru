import { describe, expect, it } from "vitest";
import { detectImageType } from "./file-validation";

const pad = (arr: number[]) => new Uint8Array([...arr, ...new Array(16).fill(0)]);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

describe("detectImageType", () => {
  it("detects JPEG", () => expect(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg"));
  it("detects PNG", () => expect(detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe("image/png"));
  it("detects WebP", () => expect(detectImageType(pad([...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")]))?.mime).toBe("image/webp"));
  it("detects HEIC", () => expect(detectImageType(pad([0, 0, 0, 24, ...ascii("ftypheic")]))?.mime).toBe("image/heic"));
  it("rejects HTML pretending to be an image", () => expect(detectImageType(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull());
  it("rejects SVG (scriptable)", () => expect(detectImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull());
  it("rejects tiny input", () => expect(detectImageType(new Uint8Array([0xff, 0xd8]))).toBeNull());
});
