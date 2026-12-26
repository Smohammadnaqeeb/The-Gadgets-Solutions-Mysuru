import { describe, expect, it } from "vitest";
import { runTool, systemPrompt, type AssistantCatalog } from "./tools";

const catalog: AssistantCatalog = {
  brands: [{ id: "b1", name: "Samsung", slug: "samsung" }],
  models: [
    { id: "m1", brandId: "b1", name: "Galaxy A55", slug: "galaxy-a55" },
    { id: "m2", brandId: "b1", name: "Galaxy S24", slug: "galaxy-s24" },
  ],
  services: [
    { id: "s1", name: "Battery Replacement", slug: "battery-replacement", shortDescription: "x", requiresInspection: false },
    { id: "s2", name: "Water Damage", slug: "water-damage-repair", shortDescription: "y", requiresInspection: true },
  ],
  availability: [
    { modelId: "m1", serviceId: "s1", isAvailable: true, note: null },
    { modelId: "m2", serviceId: "s1", isAvailable: false, note: "Parts unavailable" },
  ],
  prices: [
    {
      price_id: "p1", model_id: "m1", service_id: "s1", option_id: null, option_name: null, part_grade: null,
      price_paise: 180000, price_max_paise: null, duration_minutes: 60, warranty_days: 90, in_stock: true, is_available: true, is_demo: true,
    },
  ],
};

describe("assistant tools", () => {
  it("finds models by brand + name terms", () => {
    expect(runTool("find_models", JSON.stringify({ query: "samsung a55" }), catalog)).toEqual({
      models: [{ slug: "galaxy-a55", name: "Samsung Galaxy A55" }],
      note: undefined,
    });
  });

  it("returns only the configured price, flagged as demo", () => {
    const r = runTool("get_price", JSON.stringify({ model_slug: "galaxy-a55", service_slug: "battery-replacement" }), catalog);
    expect(r.result).toBe("priced");
    expect(r.is_demo_data).toBe(true);
    expect(JSON.stringify(r)).toContain("₹1,800");
  });

  it("requires a quotation when no price exists (never invents one)", () => {
    const r = runTool("get_price", JSON.stringify({ model_slug: "galaxy-a55", service_slug: "water-damage-repair" }), catalog);
    expect(r).toMatchObject({ result: "quote_required", requires_inspection: true });
    expect(JSON.stringify(r)).not.toMatch(/₹/);
  });

  it("reports not offered", () => {
    expect(runTool("get_price", JSON.stringify({ model_slug: "galaxy-s24", service_slug: "battery-replacement" }), catalog)).toEqual({
      result: "not_offered",
      note: "Parts unavailable",
    });
  });

  it("handles bad arguments and unknown tools safely", () => {
    expect(runTool("get_price", "{not json", catalog)).toEqual({ error: "Invalid arguments" });
    expect(runTool("delete_everything", "{}", catalog)).toEqual({ error: "Unknown tool delete_everything" });
  });

  it("system prompt carries the safety rules and no invented contact details", () => {
    const p = systemPrompt({ businessName: "Shop", city: "Mysuru", phone: null, disclaimer: "Indicative.", demoMode: true });
    expect(p).toMatch(/ONLY quote prices returned by the get_price tool/);
    expect(p).toMatch(/never give instructions to open, puncture/i);
    expect(p).toMatch(/not published yet/);
    expect(p).toMatch(/DEMO prices/);
  });
});
