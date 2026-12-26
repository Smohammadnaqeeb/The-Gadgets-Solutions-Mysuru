import { describe, expect, it } from "vitest";
import { lowestPrice, resolveEstimate, type CatalogPriceRow } from "./estimate";

const row = (over: Partial<CatalogPriceRow>): CatalogPriceRow => ({
  price_id: "p",
  model_id: "m1",
  service_id: "s1",
  option_id: null,
  option_name: null,
  part_grade: null,
  price_paise: 100_000,
  price_max_paise: null,
  duration_minutes: 60,
  warranty_days: 90,
  in_stock: true,
  is_available: true,
  is_demo: false,
  ...over,
});

describe("resolveEstimate", () => {
  it("never invents a price when none is configured", () => {
    const r = resolveEstimate({ modelId: "m1", serviceId: "s1", rows: [] });
    expect(r).toEqual({ kind: "quote_required", requiresInspection: false });
  });

  it("ignores prices for other models or services", () => {
    const r = resolveEstimate({
      modelId: "m1",
      serviceId: "s1",
      rows: [row({ model_id: "m2" }), row({ service_id: "s2" })],
    });
    expect(r.kind).toBe("quote_required");
  });

  it("reports not offered when availability is explicitly false", () => {
    const r = resolveEstimate({
      modelId: "m1",
      serviceId: "s1",
      rows: [row({})],
      availability: { is_available: false, availability_note: "Parts discontinued" },
    });
    expect(r).toEqual({ kind: "not_offered", note: "Parts discontinued" });
  });

  it("returns options sorted by price with demo flag carried through", () => {
    const r = resolveEstimate({
      modelId: "m1",
      serviceId: "s1",
      rows: [
        row({ option_id: "oem", option_name: "OEM", price_paise: 300_000, is_demo: true }),
        row({ option_id: "prm", option_name: "Premium", price_paise: 200_000 }),
      ],
    });
    expect(r.kind).toBe("priced");
    if (r.kind !== "priced") return;
    expect(r.options.map((o) => o.optionId)).toEqual(["prm", "oem"]);
    expect(r.options[1].isDemo).toBe(true);
  });

  it("names a base price without option 'Standard repair'", () => {
    const r = resolveEstimate({ modelId: "m1", serviceId: "s1", rows: [row({})] });
    expect(r.kind === "priced" && r.options[0].optionName).toBe("Standard repair");
  });

  it("carries requiresInspection", () => {
    const r = resolveEstimate({ modelId: "m1", serviceId: "s1", rows: [], requiresInspection: true });
    expect(r).toEqual({ kind: "quote_required", requiresInspection: true });
  });
});

describe("lowestPrice", () => {
  it("returns null when no prices", () => expect(lowestPrice([])).toBeNull());
  it("returns the minimum", () => expect(lowestPrice([{ price_paise: 5 }, { price_paise: 3 }, { price_paise: null }])).toBe(3));
});
