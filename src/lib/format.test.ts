import { describe, expect, it } from "vitest";
import { deviceName, formatClock, formatDuration, formatINR, formatOpeningHours, formatPriceRange, formatWarranty } from "./format";
import { formatPhone, isValidIndianMobile, normalizePhone } from "./validations/phone";

describe("formatINR", () => {
  it("formats paise as rupees with Indian grouping", () => {
    expect(formatINR(12_345_600)).toBe("₹1,23,456");
  });
  it("shows a dash for missing values", () => expect(formatINR(null)).toBe("—"));
  it("formats ranges", () => expect(formatPriceRange(200_000, 260_000)).toBe("₹2,000 – ₹2,600"));
});

describe("formatDuration / formatWarranty", () => {
  it.each([
    [45, "45 min"],
    [60, "1 hr"],
    [90, "1 hr 30 min"],
    [1440, "1 day"],
    [null, null],
  ])("duration %s → %s", (m, out) => expect(formatDuration(m)).toBe(out));

  it.each([
    [0, "No warranty"],
    [90, "3 months"],
    [30, "30 days"],
    [365, "1 year"],
    [null, null],
  ])("warranty %s → %s", (d, out) => expect(formatWarranty(d)).toBe(out));
});

describe("phone normalisation (mirrors public.normalize_phone)", () => {
  it.each([
    ["98765 43210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["123", null],
  ])("%s → %s", (input, out) => expect(normalizePhone(input)).toBe(out));

  it("validates Indian mobiles", () => {
    expect(isValidIndianMobile("9876543210")).toBe(true);
    expect(isValidIndianMobile("1234567890")).toBe(false);
  });

  it("formats for display", () => expect(formatPhone("+919876543210")).toBe("+91 98765 43210"));
});

describe("deviceName", () => {
  it.each([
    ["Google Pixel", "Pixel 8", "Google Pixel 8"],
    ["Apple iPhone", "iPhone 14", "Apple iPhone 14"],
    ["OnePlus", "OnePlus 12", "OnePlus 12"],
    ["Samsung", "Galaxy A55", "Samsung Galaxy A55"],
    ["Google Pixel Pixel 9 Pro", null, "Google Pixel 9 Pro"],
  ])("%s + %s → %s", (b, m, out) => expect(deviceName(b, m)).toBe(out));
});

describe("formatOpeningHours", () => {
  const every = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => ({ day, open: "09:00", close: "22:00" }));
  it("collapses identical days into Monday–Sunday, 9 AM–10 PM", () => {
    expect(formatOpeningHours(every)).toEqual([{ days: "Monday–Sunday", time: "9 AM–10 PM" }]);
  });
  it("groups runs and marks missing days closed", () => {
    const weekdays = every.slice(0, 5);
    expect(formatOpeningHours(weekdays)).toEqual([
      { days: "Monday–Friday", time: "9 AM–10 PM" },
      { days: "Saturday–Sunday", time: "Closed" },
    ]);
  });
  it("handles minutes and empty input", () => {
    expect(formatClock("13:30")).toBe("1:30 PM");
    expect(formatClock("00:00")).toBe("12 AM");
    expect(formatOpeningHours(null)).toEqual([]);
  });
});
