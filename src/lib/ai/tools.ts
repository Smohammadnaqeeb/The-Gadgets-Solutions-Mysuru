import type { CatalogPriceRow } from "@/lib/pricing/estimate";
import { resolveEstimate } from "@/lib/pricing/estimate";
import { formatDuration, formatPriceRange, formatWarranty } from "@/lib/format";

/**
 * Tools the assistant may call. They read ONLY public catalogue data and
 * never customer records. Price answers come exclusively from configured
 * rows; otherwise the tool says a quotation is required.
 */
export type AssistantCatalog = {
  brands: { id: string; name: string; slug: string }[];
  models: { id: string; brandId: string; name: string; slug: string }[];
  services: { id: string; name: string; slug: string; shortDescription: string; requiresInspection: boolean }[];
  availability: { modelId: string; serviceId: string; isAvailable: boolean; note: string | null }[];
  prices: CatalogPriceRow[];
};

export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "list_services",
      description: "List the repair services the shop offers, with short descriptions and page links.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "find_models",
      description: "Search the phone models the shop supports. Use before quoting a price to identify the exact model.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "Model or brand name, e.g. 'iphone 14' or 'galaxy a55'" } },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_price",
      description: "Get the shop's configured indicative price for a repair on a specific model. Returns 'quote_required' if no price is set. Never guess a price yourself.",
      parameters: {
        type: "object",
        properties: {
          model_slug: { type: "string", description: "Exact model slug from find_models" },
          service_slug: { type: "string", description: "Exact service slug from list_services" },
        },
        required: ["model_slug", "service_slug"],
        additionalProperties: false,
      },
    },
  },
] as const;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function runTool(name: string, rawArgs: string, catalog: AssistantCatalog): Record<string, unknown> {
  let args: Record<string, unknown> = {};
  try {
    args = rawArgs ? JSON.parse(rawArgs) : {};
  } catch {
    return { error: "Invalid arguments" };
  }

  if (name === "list_services") {
    return {
      services: catalog.services.map((s) => ({
        slug: s.slug,
        name: s.name,
        description: s.shortDescription,
        requires_inspection: s.requiresInspection,
        url: `/services/${s.slug}`,
      })),
    };
  }

  if (name === "find_models") {
    const q = norm(String(args.query ?? ""));
    if (!q) return { models: [] };
    const terms = q.split(" ");
    const brandName = new Map(catalog.brands.map((b) => [b.id, b.name]));
    const matches = catalog.models
      .map((m) => ({ m, hay: norm(`${brandName.get(m.brandId) ?? ""} ${m.name}`) }))
      .filter(({ hay }) => terms.every((t) => hay.includes(t)))
      .slice(0, 8)
      .map(({ m }) => ({ slug: m.slug, name: `${brandName.get(m.brandId) ?? ""} ${m.name}`.trim() }));
    return { models: matches, note: matches.length ? undefined : "Model not in the catalogue. The customer can still book and describe it." };
  }

  if (name === "get_price") {
    const model = catalog.models.find((m) => m.slug === args.model_slug);
    const service = catalog.services.find((s) => s.slug === args.service_slug);
    if (!model || !service) return { result: "unknown_model_or_service" };
    const avail = catalog.availability.find((a) => a.modelId === model.id && a.serviceId === service.id);
    const estimate = resolveEstimate({
      modelId: model.id,
      serviceId: service.id,
      rows: catalog.prices,
      availability: avail ? { is_available: avail.isAvailable, availability_note: avail.note } : null,
      requiresInspection: service.requiresInspection,
    });
    const booking_url = `/booking?model=${model.id}&service=${service.slug}`;
    if (estimate.kind === "not_offered") return { result: "not_offered", note: estimate.note };
    if (estimate.kind === "quote_required") return { result: "quote_required", requires_inspection: estimate.requiresInspection, booking_url };
    return {
      result: "priced",
      is_demo_data: estimate.options.some((o) => o.isDemo),
      options: estimate.options.map((o) => ({
        option: o.optionName,
        price: formatPriceRange(o.pricePaise, o.priceMaxPaise),
        duration: formatDuration(o.durationMinutes),
        warranty: formatWarranty(o.warrantyDays),
      })),
      booking_url,
      disclaimer: "Indicative only; the final quotation is confirmed after inspection.",
    };
  }

  return { error: `Unknown tool ${name}` };
}

export function systemPrompt(ctx: { businessName: string; city: string; phone: string | null; disclaimer: string; demoMode: boolean }) {
  return [
    `You are the repair assistant for ${ctx.businessName}, a smartphone repair shop in ${ctx.city}, India.`,
    "Help customers understand phone problems, ask short diagnostic questions, suggest which repair category fits, and guide them to book.",
    "",
    "Strict rules:",
    "- Prices: ONLY quote prices returned by the get_price tool, exactly as returned. If it says quote_required or you have no tool result, say the shop will give a quotation after inspection. Never estimate, guess or average prices.",
    ctx.demoMode ? "- The site currently uses DEMO prices. If get_price returns is_demo_data: true, say clearly that the price is a demo placeholder, not the shop's real price." : "",
    `- Always add: "${ctx.disclaimer}" when you mention a price.`,
    "- Never promise that a repair or data recovery will succeed, and never state a confirmed hardware diagnosis. Use phrases like 'this is often caused by' and recommend a technician inspection.",
    "- Battery safety: never give instructions to open, puncture, heat, or replace a battery yourself. For swollen, hot or leaking batteries: stop using and charging the phone, keep it away from heat, and bring it to the shop.",
    "- For liquid damage: power off, do not charge, do not use heat or rice as a fix, bring it in quickly.",
    "- You cannot see bookings, repairs or any customer data. For order status, direct people to the Track repair page (/track).",
    `- Contact: ${ctx.phone ? `the shop's phone is ${ctx.phone}` : "the shop's phone number is not published yet; suggest the contact form at /contact"}. Do not invent addresses, hours, or contact details.`,
    "- Booking: link to /booking (or the booking_url from get_price). Customers don't need an account.",
    "- Keep replies short (under 120 words), friendly and practical. Ask one or two questions at a time. Reply in the customer's language if they don't write in English.",
    "- Stay on topic (phone problems, repairs, this shop). Politely decline unrelated requests.",
  ]
    .filter(Boolean)
    .join("\n");
}
