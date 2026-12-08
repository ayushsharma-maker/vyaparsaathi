import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeTotals, isInterstate, resolvePrice, validateLine } from "./pricing";
import type { Business, DocItem, DocTotals } from "./types";

export type LineDraft = {
  product_id: string | null;
  qty: number;
  /** Human override. If omitted the price comes from customer rate or catalogue. */
  unit_price?: number | null;
  discount_pct?: number;
  /** Only for custom (non-catalogue) lines */
  description?: string;
  unit?: string;
  gst_rate?: number;
};

/**
 * Builds validated document lines and totals from the database — never from client-sent amounts.
 * Throws an Error with a plain-language message when something is wrong.
 */
export async function buildDocument(
  supabase: SupabaseClient,
  business: Business,
  customerId: string,
  drafts: LineDraft[],
): Promise<{ items: Omit<DocItem, "id">[]; totals: DocTotals; isInterstate: boolean; placeOfSupply: string }> {
  if (!drafts.length) throw new Error("Add at least one item.");
  const { data: customer, error: cErr } = await supabase.from("customers").select("id, state, state_code").eq("id", customerId).eq("business_id", business.id).single();
  if (cErr || !customer) throw new Error("Please choose a customer.");

  const ids = [...new Set(drafts.map((d) => d.product_id).filter(Boolean))] as string[];
  const [{ data: products }, { data: cprices }] = await Promise.all([
    ids.length ? supabase.from("products").select("id, name, unit, hsn, gst_rate, price, is_active").eq("business_id", business.id).in("id", ids) : Promise.resolve({ data: [] as never[] }),
    ids.length ? supabase.from("customer_prices").select("product_id, price").eq("customer_id", customerId).in("product_id", ids) : Promise.resolve({ data: [] as never[] }),
  ]);
  const pmap = new Map((products ?? []).map((p) => [p.id as string, p]));
  const cpmap = new Map((cprices ?? []).map((c) => [c.product_id as string, Number(c.price)]));

  const lines = drafts.map((d, i) => {
    if (d.product_id) {
      const p = pmap.get(d.product_id);
      if (!p) throw new Error(`Line ${i + 1}: product not found in your catalogue.`);
      const price = d.unit_price != null && Number.isFinite(Number(d.unit_price)) ? Number(d.unit_price) : resolvePrice(Number(p.price), cpmap.get(p.id)).price;
      return { product_id: p.id as string, description: p.name as string, hsn: (p.hsn as string) ?? null, unit: p.unit as string, qty: Number(d.qty), unit_price: price, discount_pct: Number(d.discount_pct ?? 0), gst_rate: Number(p.gst_rate) };
    }
    if (!d.description?.trim()) throw new Error(`Line ${i + 1}: add a description.`);
    return { product_id: null, description: d.description.trim(), hsn: null, unit: d.unit || "pc", qty: Number(d.qty), unit_price: Number(d.unit_price ?? NaN), discount_pct: Number(d.discount_pct ?? 0), gst_rate: Number(d.gst_rate ?? 18) };
  });

  lines.forEach((l, i) => {
    const err = validateLine(l);
    if (err) throw new Error(`Line ${i + 1} (${l.description}): ${err}`);
  });

  const inter = isInterstate(business.state_code, customer.state_code);
  const totals = computeTotals(lines, inter);
  const items = lines.map((l, i) => ({
    ...l,
    taxable_amount: totals.lines[i].taxable_amount,
    tax_amount: totals.lines[i].tax_amount,
    line_total: totals.lines[i].line_total,
    position: i + 1,
  }));
  const { lines: _omit, ...docTotals } = totals;
  void _omit;
  return { items, totals: docTotals, isInterstate: inter, placeOfSupply: customer.state ?? business.state };
}
