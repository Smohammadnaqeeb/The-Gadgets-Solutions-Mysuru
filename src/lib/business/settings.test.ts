import { describe, expect, it } from "vitest";
import { mapSettings, whatsappLink } from "./settings";

describe("mapSettings", () => {
  it("keeps missing contact details as null (never invented)", () => {
    const s = mapSettings([{ key: "business.contact", value: { phone: null, email: "" } }]);
    expect(s.contact.phone).toBeNull();
    expect(s.contact.email).toBeNull();
    expect(s.isFallback).toBe(false);
  });

  it("defaults features to off except accounts", () => {
    const s = mapSettings([]);
    expect(s.features).toEqual({
      pickupEnabled: false,
      onlinePaymentsEnabled: false,
      whatsappEnabled: false,
      aiAssistantEnabled: false,
      customerAccountsEnabled: true,
    });
  });

  it("parses time slots and drops malformed entries", () => {
    const s = mapSettings([{ key: "booking.time_slots", value: [{ id: "a", label: "A" }, { id: 1 }, null] }]);
    expect(s.timeSlots).toEqual([{ id: "a", label: "A" }]);
  });

  it("builds a WhatsApp link only when configured", () => {
    expect(whatsappLink(mapSettings([]))).toBeNull();
    const s = mapSettings([{ key: "business.contact", value: { whatsapp: "+91 98765 43210" } }]);
    expect(whatsappLink(s, "Hi")).toBe("https://wa.me/919876543210?text=Hi");
  });
});
