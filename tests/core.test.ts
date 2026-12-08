import { describe, expect, it } from "vitest";
import { computeLine, computeTotals, isInterstate, resolvePrice, validateLine } from "../src/lib/pricing";
import { parseOrderText } from "../src/lib/ai/demo-parser";
import { matchProduct } from "../src/lib/matching";
import { reviewExtraction, type ReviewProduct } from "../src/lib/order-review";
import { amountInWords } from "../src/lib/format";

const P = (id: string, name: string, brand: string, category: string, unit: string, aliases: string[], price = 100, stock = 100, gst = 18): ReviewProduct => ({
  id, name, brand, category, unit, aliases, price, stock, gst_rate: gst, hsn: null, image_url: null,
});

const catalogue: ReviewProduct[] = [
  P("ut", "UltraTech OPC 53 Grade Cement 50kg", "UltraTech", "Cement", "bag", ["ultratech", "opc", "opc 53", "cement"], 395, 820, 28),
  P("acc", "ACC Gold Water Shield PPC Cement 50kg", "ACC", "Cement", "bag", ["acc", "ppc", "cement"], 385, 540, 28),
  P("amb", "Ambuja Plus PPC Cement 50kg", "Ambuja", "Cement", "bag", ["ambuja", "ppc", "cement"], 390, 460, 28),
  P("jsw12", "JSW Neosteel 550D TMT Bar 12mm", "JSW", "Steel", "kg", ["jsw", "tmt", "sariya", "12mm", "steel"], 69, 7800),
  P("tata8", "Tata Tiscon 550SD TMT Bar 8mm", "Tata Tiscon", "Steel", "kg", ["tata", "tmt", "sariya", "8mm"], 72, 6500),
  P("kaj", "Kajaria Vitrified Floor Tile 600x600 Glossy (4 pcs)", "Kajaria", "Tiles", "box", ["kajaria", "600x600", "2x2", "tile"], 720, 240),
  P("som", "Somany Ceramic Wall Tile 300x450 (6 pcs)", "Somany", "Tiles", "box", ["somany", "wall", "tile"], 540, 180),
  P("fix", "Dr. Fixit LW+ Waterproofing 1L", "Pidilite", "Adhesives", "pc", ["dr fixit", "fixit", "waterproofing"], 230, 120),
  P("cera", "Cera Table-Top Wash Basin", "Cera", "Sanitaryware", "pc", ["cera", "basin", "wash basin"], 2450, 3),
  P("hav", "Havells Lifeline 2.5 sq mm Wire 90m", "Havells", "Electrical", "coil", ["havells", "wire", "2.5"], 2650, 48),
  P("pol", "Polycab Optima 1.5 sq mm Wire 90m", "Polycab", "Electrical", "coil", ["polycab", "wire", "1.5"], 1780, 9),
];

describe("GST maths", () => {
  it("computes a line with discount and tax", () => {
    expect(computeLine({ qty: 100, unit_price: 395, gst_rate: 28 })).toEqual({ gross: 39500, discount: 0, taxable_amount: 39500, tax_amount: 11060, line_total: 50560 });
    expect(computeLine({ qty: 3, unit_price: 99.99, discount_pct: 10, gst_rate: 18 })).toEqual({ gross: 299.97, discount: 30, taxable_amount: 269.97, tax_amount: 48.59, line_total: 318.56 });
  });
  it("splits CGST/SGST intra-state and uses IGST inter-state", () => {
    const lines = [{ qty: 10, unit_price: 395, gst_rate: 28 }, { qty: 20, unit_price: 720, gst_rate: 18 }];
    const intra = computeTotals(lines, false);
    expect(intra.taxable_total).toBe(18350);
    expect(intra.tax_total).toBe(3698);
    expect(intra.cgst + intra.sgst).toBe(3698);
    expect(intra.igst).toBe(0);
    expect(intra.total).toBe(22048);
    const inter = computeTotals(lines, true);
    expect(inter.igst).toBe(3698);
    expect(inter.cgst).toBe(0);
  });
  it("splits odd paise without losing money", () => {
    const t = computeTotals([{ qty: 1, unit_price: 0.05, gst_rate: 18 }], false);
    expect(t.tax_total).toBe(0.01);
    expect(t.cgst + t.sgst).toBe(0.01);
  });
  it("validates inputs", () => {
    expect(validateLine({ qty: 0, unit_price: 1, gst_rate: 18 })).toMatch(/Quantity/);
    expect(validateLine({ qty: 1, unit_price: -1, gst_rate: 18 })).toMatch(/negative/);
    expect(validateLine({ qty: 1, unit_price: 1, gst_rate: 15 })).toMatch(/GST/);
    expect(validateLine({ qty: 1, unit_price: 1, gst_rate: 18 })).toBeNull();
  });
  it("prefers the customer's special price", () => {
    expect(resolvePrice(395, 380)).toEqual({ price: 380, source: "customer" });
    expect(resolvePrice(395, null)).toEqual({ price: 395, source: "catalogue" });
  });
  it("detects inter-state supply", () => {
    expect(isInterstate("08", "24")).toBe(true);
    expect(isInterstate("08", "08")).toBe(false);
  });
  it("writes amounts in Indian words", () => {
    expect(amountInWords(125430.5)).toBe("One Lakh Twenty Five Thousand Four Hundred Thirty Rupees and Fifty Paise Only");
  });
});

describe("demo order parser", () => {
  it("reads a Hinglish WhatsApp order", () => {
    const o = parseOrderText("Namaste bhai, kal site pe bhejna hai:\n100 bag ultratech opc 53\n600 kg 12mm JSW sariya\n10 tin dr fixit\nDelivery Malviya Nagar site, subah 10 baje tak");
    expect(o.items.map((i) => [i.quantity, i.unit])).toEqual([[100, "bag"], [600, "kg"], [10, "tin"]]);
    expect(o.items[1].product_query.toLowerCase()).toContain("12mm");
    expect(o.delivery_note).toMatch(/Malviya Nagar/);
  });
  it("reads a spoken order with Hindi numbers", () => {
    const o = parseOrderText("Haan ji, Suresh bol raha hoon Ajmer se. Ambuja cement ke pachas bag chahiye, aur 20 box Kajaria 2x2 tile glossy wali. Aur haan, 5 Cera wash basin bhi bhej dena. Payment agle hafte.");
    expect(o.items.map((i) => i.quantity)).toEqual([50, 20, 5]);
  });
  it("reads a numbered purchase order", () => {
    const o = parseOrderText("PURCHASE ORDER PB/2026/1187\n1. Astral CPVC pipe 3/4 inch - 40 lengths\n2. Supreme uPVC pipe 1 inch - 25 lengths\n4. Jaquar pillar cock - 6 nos");
    expect(o.items.map((i) => i.quantity)).toEqual([40, 25, 6]);
    expect(o.items[0].product_query).toContain("3/4");
  });
  it("reads trailing quantities", () => {
    const o = parseOrderText("Havells 2.5mm wire - 4 coil\nAnchor switch 6A - 40\nGodrej lock - 3");
    expect(o.items.map((i) => i.quantity)).toEqual([4, 40, 3]);
  });
});

describe("catalogue matching", () => {
  it("matches brand + grade", () => {
    expect(matchProduct("ultratech opc 53", catalogue)).toMatchObject({ product_id: "ut", status: "matched" });
    expect(matchProduct("12mm JSW sariya", catalogue)).toMatchObject({ product_id: "jsw12", status: "matched" });
    expect(matchProduct("Kajaria 2x2 tile glossy", catalogue)).toMatchObject({ product_id: "kaj", status: "matched" });
    expect(matchProduct("Havells 2.5mm wire", catalogue)).toMatchObject({ product_id: "hav", status: "matched" });
  });
  it("is unsure when brand is missing", () => {
    const r = matchProduct("cement", catalogue);
    expect(r.status).toBe("check");
    expect(r.alternatives.length).toBeGreaterThan(1);
  });
  it("does not invent products", () => {
    expect(matchProduct("marble polish", catalogue).status).toBe("not_found");
  });
  it("never auto-verifies when the customer asked for something the product lacks", () => {
    const white = matchProduct("white cement ultratech", catalogue);
    expect(white.status).toBe("check");
    expect(white.unmatched).toContain("white");
    expect(matchProduct("ambuja cement", catalogue)).toMatchObject({ product_id: "amb", status: "matched" });
    expect(matchProduct("acc gold cement", catalogue)).toMatchObject({ product_id: "acc", status: "matched" });
    expect(matchProduct("8mm tata sariya", catalogue)).toMatchObject({ product_id: "tata8", status: "matched" });
    expect(matchProduct("polycab 1.5", catalogue)).toMatchObject({ product_id: "pol", status: "matched" });
  });
});

describe("order review", () => {
  it("applies customer price, flags stock and unknown items", () => {
    const extracted = parseOrderText("100 bag ultratech opc 53\n5 Cera wash basin\nmarble polish - 2 ltr");
    const prices = new Map([["c1", new Map([["ut", 380]])]]);
    const r = reviewExtraction(extracted, catalogue, [{ id: "c1", name: "Sharma Constructions", contact_person: "Rakesh", phone: "+91 98290 11223" }], prices, {
      sender_phone: "9829011223",
    });
    expect(r.customer).toMatchObject({ id: "c1", confidence: "matched" });
    expect(r.lines[0]).toMatchObject({ product_id: "ut", unit_price: 380, price_source: "customer", status: "verified", line_total: 48640 });
    expect(r.lines[1]).toMatchObject({ product_id: "cera", status: "check" });
    expect(r.lines[1].warnings.join()).toMatch(/Only 3/);
    expect(r.lines[2]).toMatchObject({ product_id: null, status: "problem" });
  });
});
