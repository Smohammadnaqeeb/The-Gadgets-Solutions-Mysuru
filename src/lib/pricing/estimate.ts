/**
 * Pure estimate resolution used by the estimator, booking flow and AI
 * assistant. It never fabricates a price: if no active price row exists the
 * result is `quote_required`.
 */

export type CatalogPriceRow = {
  price_id: string | null;
  model_id: string | null;
  service_id: string | null;
  option_id: string | null;
  option_name: string | null;
  part_grade: string | null;
  price_paise: number | null;
  price_max_paise: number | null;
  duration_minutes: number | null;
  warranty_days: number | null;
  in_stock: boolean | null;
  is_available: boolean | null;
  is_demo: boolean | null;
};

export type EstimateOption = {
  optionId: string | null;
  optionName: string;
  partGrade: string | null;
  pricePaise: number;
  priceMaxPaise: number | null;
  durationMinutes: number | null;
  warrantyDays: number | null;
  inStock: boolean;
  isDemo: boolean;
};

export type Availability = { offered: boolean; note?: string | null };

export type EstimateResult =
  | { kind: "not_offered"; note: string | null }
  | { kind: "quote_required"; requiresInspection: boolean }
  | { kind: "priced"; options: EstimateOption[]; requiresInspection: boolean };

export function resolveEstimate(params: {
  modelId: string;
  serviceId: string;
  rows: CatalogPriceRow[];
  /** From model_repair_services: undefined = not configured for this model. */
  availability?: { is_available: boolean; availability_note: string | null } | null;
  requiresInspection?: boolean;
}): EstimateResult {
  const { modelId, serviceId, rows, availability, requiresInspection = false } = params;

  if (availability && !availability.is_available) {
    return { kind: "not_offered", note: availability.availability_note };
  }

  const options: EstimateOption[] = rows
    .filter(
      (r) =>
        r.model_id === modelId &&
        r.service_id === serviceId &&
        r.is_available !== false &&
        typeof r.price_paise === "number",
    )
    .map((r) => ({
      optionId: r.option_id,
      optionName: r.option_name ?? "Standard repair",
      partGrade: r.part_grade,
      pricePaise: r.price_paise as number,
      priceMaxPaise: r.price_max_paise,
      durationMinutes: r.duration_minutes,
      warrantyDays: r.warranty_days,
      inStock: r.in_stock !== false,
      isDemo: Boolean(r.is_demo),
    }))
    .sort((a, b) => a.pricePaise - b.pricePaise);

  if (!options.length) return { kind: "quote_required", requiresInspection };
  return { kind: "priced", options, requiresInspection };
}

/** Lowest configured price across rows ("from ₹X"), or null. */
export function lowestPrice(rows: Pick<CatalogPriceRow, "price_paise">[]): number | null {
  const prices = rows.map((r) => r.price_paise).filter((p): p is number => typeof p === "number");
  return prices.length ? Math.min(...prices) : null;
}
