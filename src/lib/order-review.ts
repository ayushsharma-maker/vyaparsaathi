/**
 * Turns an AI/parser extraction into a reviewed draft: catalogue match, customer price,
 * stock check and plain-language warnings. Pure and deterministic, so it is unit-tested.
 */
import type { ExtractedOrder } from "./ai/types";
import { matchProduct, normaliseUnit, type CatalogueProduct, type MatchCandidate } from "./matching";
import { computeLine, resolvePrice } from "./pricing";

export type ReviewProduct = CatalogueProduct & { price: number; stock: number; gst_rate: number; hsn: string | null; image_url: string | null };
export type ReviewCustomer = { id: string; name: string; contact_person: string | null; phone: string | null };

export type ReviewLine = {
  key: string;
  raw: string;
  query: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number | null;
  unit: string | null;
  asked_unit: string | null;
  unit_price: number | null;
  price_source: "customer" | "catalogue" | null;
  gst_rate: number | null;
  stock: number | null;
  line_total: number | null;
  confidence: number;
  status: "verified" | "check" | "problem";
  warnings: string[];
  alternatives: MatchCandidate[];
};

export type ReviewedDraft = {
  customer: { id: string | null; name: string | null; confidence: "matched" | "check" | "none" };
  lines: ReviewLine[];
  delivery_note: string | null;
  notes: string[];
  summary: { verified: number; check: number; problem: number };
};

const digits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "").slice(-10);

export function findCustomer(
  extracted: { customer_name: string | null; customer_phone: string | null },
  customers: ReviewCustomer[],
  hint?: { customer_id?: string | null; sender_name?: string | null; sender_phone?: string | null },
) {
  if (hint?.customer_id) {
    const c = customers.find((x) => x.id === hint.customer_id);
    if (c) return { id: c.id, name: c.name, confidence: "matched" as const };
  }
  const phone = digits(hint?.sender_phone || extracted.customer_phone);
  if (phone.length === 10) {
    const c = customers.find((x) => digits(x.phone) === phone);
    if (c) return { id: c.id, name: c.name, confidence: "matched" as const };
  }
  const name = (hint?.sender_name || extracted.customer_name || "").toLowerCase().trim();
  if (name) {
    const c = customers.find((x) => x.name.toLowerCase().includes(name) || (x.contact_person ?? "").toLowerCase() === name);
    if (c) return { id: c.id, name: c.name, confidence: "check" as const };
  }
  return { id: null, name: extracted.customer_name, confidence: "none" as const };
}

export function reviewLine(
  item: { raw: string; product_query: string; quantity: number | null; unit: string | null },
  catalogue: ReviewProduct[],
  customerPrices: Map<string, number>,
  key: string,
  forcedProductId?: string | null,
): ReviewLine {
  const warnings: string[] = [];
  const match = forcedProductId
    ? { product_id: forcedProductId, confidence: 1, status: "matched" as const, alternatives: [] }
    : matchProduct(item.product_query, catalogue);
  const product = match.product_id ? catalogue.find((p) => p.id === match.product_id) ?? null : null;
  let status: ReviewLine["status"] = "verified";

  if (!product) {
    warnings.push("Not found in your catalogue. Pick a product or remove this line.");
    status = "problem";
  } else if (match.status === "check") {
    const extra = "unmatched" in match && match.unmatched?.length ? match.unmatched : [];
    warnings.push(
      extra.length
        ? `Customer asked for “${extra.join(" ")}”, which this product does not mention. It may be a different item.`
        : "Not fully sure about this product. Please confirm the match.",
    );
    status = "check";
  }

  const qty = item.quantity;
  if (qty == null || qty <= 0) {
    warnings.push("Quantity is not clear.");
    status = "problem";
  }

  const askedUnit = normaliseUnit(item.unit);
  if (product && askedUnit && askedUnit !== product.unit) {
    warnings.push(`Customer said “${item.unit}”, catalogue sells per ${product.unit}.`);
    if (status === "verified") status = "check";
  }

  let unit_price: number | null = null;
  let price_source: ReviewLine["price_source"] = null;
  let line_total: number | null = null;
  if (product) {
    const r = resolvePrice(product.price, customerPrices.get(product.id));
    unit_price = r.price;
    price_source = r.source;
    if (qty && qty > 0) line_total = computeLine({ qty, unit_price, gst_rate: product.gst_rate }).line_total;
    if (qty && qty > product.stock) {
      warnings.push(product.stock <= 0 ? "Out of stock." : `Only ${product.stock} ${product.unit} in stock.`);
      if (status === "verified") status = "check";
    }
  }

  return {
    key,
    raw: item.raw,
    query: item.product_query,
    product_id: product?.id ?? null,
    product_name: product?.name ?? null,
    quantity: qty,
    unit: product?.unit ?? askedUnit,
    asked_unit: item.unit,
    unit_price,
    price_source,
    gst_rate: product?.gst_rate ?? null,
    stock: product?.stock ?? null,
    line_total,
    confidence: match.confidence,
    status,
    warnings,
    alternatives: match.alternatives.filter((a) => a.product_id !== product?.id),
  };
}

export function reviewExtraction(
  extracted: ExtractedOrder,
  catalogue: ReviewProduct[],
  customers: ReviewCustomer[],
  customerPricesByCustomer: Map<string, Map<string, number>>,
  hint?: { customer_id?: string | null; sender_name?: string | null; sender_phone?: string | null },
): ReviewedDraft {
  const customer = findCustomer(extracted, customers, hint);
  const prices = (customer.id && customerPricesByCustomer.get(customer.id)) || new Map<string, number>();
  const lines = extracted.items.map((it, i) => reviewLine(it, catalogue, prices, `l${i}`));
  const summary = {
    verified: lines.filter((l) => l.status === "verified").length,
    check: lines.filter((l) => l.status === "check").length,
    problem: lines.filter((l) => l.status === "problem").length,
  };
  return { customer, lines, delivery_note: extracted.delivery_note, notes: extracted.notes, summary };
}
