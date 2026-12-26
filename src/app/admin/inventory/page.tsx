import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { adjustStock, saveInventoryItem } from "@/app/admin/manage-actions";
import { AdminHeader, Panel, Table, Td, Th } from "@/components/dashboard/ui";
import { ActionForm } from "@/components/dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/form-controls";
import { EmptyState, Notice } from "@/components/ui/misc";
import { formatDateTime, formatINR } from "@/lib/format";

export const metadata = { title: "Inventory" };

const GRADES = ["original", "oem", "premium", "compatible", "refurbished", "not_applicable"];

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ low?: string; item?: string }> }) {
  const [user, sp] = await Promise.all([requireStaff(), searchParams]);
  const isAdmin = user.role === "admin";
  const supabase = await createClient();
  const q = supabase.from("inventory").select("*, inventory_compatible_models(model_id)").order("name");
  const [{ data: items }, { data: models }, { data: txns }] = await Promise.all([
    q,
    supabase.from("phone_models").select("id, name, phone_brands(name)").eq("is_active", true).order("name"),
    supabase.from("inventory_transactions").select("*, inventory(name), profiles(full_name)").order("created_at", { ascending: false }).limit(15),
  ]);
  const list = sp.low ? (items ?? []).filter((i) => i.quantity <= i.min_stock) : (items ?? []);
  const low = (items ?? []).filter((i) => i.is_active && i.quantity <= i.min_stock);
  const value = (items ?? []).reduce((a, i) => a + i.quantity * i.purchase_cost_paise, 0);

  return (
    <>
      <AdminHeader title="Inventory" description={`${items?.length ?? 0} parts · stock value at cost ${formatINR(value)}`} actions={<a href={sp.low ? "/admin/inventory" : "/admin/inventory?low=1"} className="text-sm text-titanium-400 hover:text-white">{sp.low ? "Show all" : "Low stock only"}</a>} />
      {low.length > 0 && <Notice tone="warning" className="mb-6" title={`${low.length} part${low.length > 1 ? "s" : ""} at or below minimum stock`}>{low.map((i) => i.name).join(", ")}</Notice>}

      {list.length ? (
        <Table>
          <thead><tr><Th>Part</Th><Th>Grade</Th><Th>Stock</Th><Th>Cost / Price</Th><Th>Supplier</Th>{isAdmin && <Th>Adjust stock</Th>}</tr></thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.id}>
                <Td>
                  <p className="font-medium text-white">{i.name} {i.is_demo && <Badge tone="warning">Demo</Badge>}</p>
                  <p className="text-xs text-titanium-500">{i.sku} · {i.category} · fits {i.inventory_compatible_models.length || "any"} model{i.inventory_compatible_models.length === 1 ? "" : "s"}</p>
                </Td>
                <Td>{i.part_grade.replace("_", " ")}</Td>
                <Td className="tabular">
                  <span className={i.quantity <= i.min_stock ? "text-warning" : ""}>{i.quantity}</span>
                  <span className="text-titanium-500"> / min {i.min_stock}</span>
                </Td>
                <Td className="tabular whitespace-nowrap">{formatINR(i.purchase_cost_paise)} / {formatINR(i.selling_price_paise)}</Td>
                <Td>{i.supplier ?? "—"}</Td>
                {isAdmin && (
                  <Td>
                    <ActionForm action={adjustStock.bind(null, i.id)} submitLabel="Apply" submitVariant="outline" className="flex flex-wrap items-center gap-2 [&>button]:mt-0">
                      <Input name="change" type="number" aria-label={`Quantity change for ${i.name}`} className="h-9 w-20" required />
                      <NativeSelect name="reason" aria-label="Reason" className="h-9 w-36" defaultValue="purchase">
                        <option value="purchase">Received</option>
                        <option value="adjustment">Correction (±)</option>
                        <option value="damaged">Damaged</option>
                        <option value="supplier_return">Returned</option>
                      </NativeSelect>
                      <Input name="note" aria-label="Note" placeholder="Note" className="h-9 w-32" />
                    </ActionForm>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <EmptyState title={sp.low ? "No low-stock parts" : "No parts yet"} />
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        {isAdmin && (
          <Panel title="Add a part">
            <ActionForm action={saveInventoryItem} submitLabel="Add part" className="grid gap-3 sm:grid-cols-2">
              <Field id="i-sku" label="SKU"><Input name="sku" required /></Field>
              <Field id="i-name" label="Name"><Input name="name" required /></Field>
              <Field id="i-cat" label="Category"><Input name="category" placeholder="display, battery…" required /></Field>
              <Field id="i-grade" label="Quality"><NativeSelect name="part_grade" defaultValue="compatible">{GRADES.map((g) => <option key={g} value={g}>{g.replace("_", " ")}</option>)}</NativeSelect></Field>
              <Field id="i-cost" label="Purchase cost (₹)"><Input name="purchase_cost" type="number" min={0} required /></Field>
              <Field id="i-price" label="Selling price (₹)"><Input name="selling_price" type="number" min={0} required /></Field>
              <Field id="i-qty" label="Opening quantity"><Input name="initial_quantity" type="number" min={0} defaultValue={0} /></Field>
              <Field id="i-min" label="Minimum stock"><Input name="min_stock" type="number" min={0} defaultValue={1} /></Field>
              <Field id="i-sup" label="Supplier" optional className="sm:col-span-2"><Input name="supplier" /></Field>
              <Field id="i-models" label="Compatible models" optional hint="Hold Ctrl/Cmd to select several." className="sm:col-span-2">
                <select name="models" multiple className="h-40 w-full rounded-md border border-graphite-700 bg-graphite-900 p-2 text-sm text-white">
                  {models?.map((m) => <option key={m.id} value={m.id}>{(m.phone_brands as { name: string } | null)?.name} {m.name}</option>)}
                </select>
              </Field>
            </ActionForm>
          </Panel>
        )}
        <Panel title="Stock history">
          {txns?.length ? (
            <ul className="space-y-2 text-sm">
              {txns.map((t) => (
                <li key={t.id} className="flex flex-wrap justify-between gap-2 text-titanium-300">
                  <span>
                    <span className={t.quantity_change > 0 ? "text-success" : "text-warning"}>{t.quantity_change > 0 ? "+" : ""}{t.quantity_change}</span>{" "}
                    {(t.inventory as { name: string } | null)?.name} <span className="text-titanium-500">({t.reason.replace(/_/g, " ")}{t.note ? `: ${t.note}` : ""})</span>
                  </span>
                  <span className="text-titanium-500">{formatDateTime(t.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-titanium-500">No stock movements yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
