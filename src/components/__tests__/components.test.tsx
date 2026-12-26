import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DamageSelector } from "@/components/devices/damage-selector";
import { EstimateResultPanel } from "@/components/devices/estimate-result";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe("DamageSelector (2D fallback for the 3D phone)", () => {
  it("exposes every hotspot as a labelled, pressable button", async () => {
    const onSelect = vi.fn();
    render(<DamageSelector selected="screen" onSelect={onSelect} />);
    const screenBtn = screen.getByRole("button", { name: /Screen:/ });
    expect(screenBtn).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: /Charging port:/ }));
    expect(onSelect).toHaveBeenCalledWith("charging_port");
    expect(screen.getAllByRole("button")).toHaveLength(7);
  });
});

describe("EstimateResultPanel", () => {
  const base = { selectedOptionId: null, onSelectOption: vi.fn(), bookHref: "/booking?model=m", disclaimer: "Indicative only.", deviceLabel: "Galaxy A55", serviceName: "Battery" };

  it("never shows a price when none is configured", () => {
    render(<EstimateResultPanel {...base} result={{ kind: "quote_required", requiresInspection: false }} />);
    expect(screen.getByText("Contact us for a quotation")).toBeInTheDocument();
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Book an inspection" })).toHaveAttribute("href", "/booking?model=m");
  });

  it("labels demo prices and shows the disclaimer", () => {
    render(
      <EstimateResultPanel
        {...base}
        result={{
          kind: "priced",
          requiresInspection: false,
          options: [{ optionId: null, optionName: "Standard repair", partGrade: null, pricePaise: 180000, priceMaxPaise: null, durationMinutes: 60, warrantyDays: 90, inStock: true, isDemo: true }],
        }}
      />,
    );
    expect(screen.getByText("₹1,800")).toBeInTheDocument();
    expect(screen.getByText("Demo price")).toBeInTheDocument();
    expect(screen.getByText("Indicative only.")).toBeInTheDocument();
  });
});
