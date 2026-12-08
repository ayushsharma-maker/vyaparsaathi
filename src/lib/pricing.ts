/**
 * Deterministic GST and totals maths. This is the only place amounts are calculated in the app;
 * the AI never produces prices or totals.
 */
import type { DocTotals } from "./types";

export const GST_RATES = [0, 5, 12, 18, 28] as const;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type LineInput = {
  qty: number;
  unit_price: number;
  discount_pct?: number;
  gst_rate: number;
};

export type LineResult = {
  gross: number;
  discount: number;
  taxable_amount: number;
  tax_amount: number;
  line_total: number;
};

export function validateLine(l: LineInput): string | null {
  if (!Number.isFinite(l.qty) || l.qty <= 0) return "Quantity must be more than 0";
  if (!Number.isFinite(l.unit_price) || l.unit_price < 0) return "Price cannot be negative";
  const d = l.discount_pct ?? 0;
  if (!Number.isFinite(d) || d < 0 || d > 100) return "Discount must be between 0 and 100%";
  if (!GST_RATES.includes(l.gst_rate as (typeof GST_RATES)[number])) return "GST rate must be 0, 5, 12, 18 or 28%";
  return null;
}

export function computeLine(l: LineInput): LineResult {
  const gross = round2(l.qty * l.unit_price);
  const discount = round2(gross * ((l.discount_pct ?? 0) / 100));
  const taxable = round2(gross - discount);
  const tax = round2(taxable * (l.gst_rate / 100));
  return { gross, discount, taxable_amount: taxable, tax_amount: tax, line_total: round2(taxable + tax) };
}

/** Intra-state supply splits GST equally into CGST + SGST; inter-state supply is IGST. */
export function computeTotals(lines: LineInput[], isInterstate: boolean): DocTotals & { lines: LineResult[] } {
  const results = lines.map(computeLine);
  const subtotal = round2(results.reduce((s, r) => s + r.gross, 0));
  const discount_total = round2(results.reduce((s, r) => s + r.discount, 0));
  const taxable_total = round2(results.reduce((s, r) => s + r.taxable_amount, 0));
  const tax_total = round2(results.reduce((s, r) => s + r.tax_amount, 0));
  const cgst = isInterstate ? 0 : round2(tax_total / 2);
  const sgst = isInterstate ? 0 : round2(tax_total - cgst);
  const igst = isInterstate ? tax_total : 0;
  return { lines: results, subtotal, discount_total, taxable_total, cgst, sgst, igst, tax_total, total: round2(taxable_total + tax_total) };
}

/** GST breakup by rate, used on the quotation document. */
export function taxBreakup(lines: (LineInput & { taxable_amount?: number })[]) {
  const map = new Map<number, { taxable: number; tax: number }>();
  for (const l of lines) {
    const r = computeLine(l);
    const cur = map.get(l.gst_rate) ?? { taxable: 0, tax: 0 };
    cur.taxable = round2(cur.taxable + r.taxable_amount);
    cur.tax = round2(cur.tax + r.tax_amount);
    map.set(l.gst_rate, cur);
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([rate, v]) => ({ rate, ...v }));
}

export function isInterstate(businessStateCode: string | null | undefined, customerStateCode: string | null | undefined) {
  if (!businessStateCode || !customerStateCode) return false;
  return businessStateCode !== customerStateCode;
}

/** Customer-specific price wins over the catalogue price. */
export function resolvePrice(productPrice: number, customerPrice?: number | null) {
  return customerPrice != null ? { price: Number(customerPrice), source: "customer" as const } : { price: Number(productPrice), source: "catalogue" as const };
}
