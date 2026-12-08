/**
 * Order Desk evaluation: runs labelled order lines through the real demo parser and catalogue matcher,
 * against the real demo catalogue (read from the seed migration), and reports accuracy and safety.
 *
 *   npm run eval
 *
 * Results are printed and written to evals/results.json. The one hard gate is safety:
 * the system must never auto-verify a wrong product.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseOrderText } from "../src/lib/ai/demo-parser";
import { matchProduct, normaliseUnit, type CatalogueProduct } from "../src/lib/matching";

type Kind = "clear" | "hinglish" | "ambiguous" | "variant_not_stocked" | "not_in_catalogue";
type Case = { text: string; qty: number; unit: string | null; expect: string[]; kind: Kind };

/* ------------------------------------------------------------------ catalogue from the seed SQL */
function loadCatalogue(): (CatalogueProduct & { sku: string })[] {
  const sql = readFileSync(join(__dirname, "../supabase/migrations/0003_demo_seed.sql"), "utf8");
  const block = sql.slice(sql.indexOf("insert into public.products"), sql.indexOf("-- Customers"));
  const rows = [...block.matchAll(/\(bid,'([^']+)','([^']+)','([^']+)','([^']+)','([^']+)','[^']*',\d+,[\d.]+,[\d.]+,\d+,\d+,'\{(.*?)\}'\)/g)];
  return rows.map((m) => ({
    id: m[1],
    sku: m[1],
    name: m[2],
    brand: m[3],
    category: m[4],
    unit: m[5],
    aliases: [...m[6].matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((a) => (a[1] ?? a[2]).replace(/\\"/g, '"')),
  }));
}

/* ------------------------------------------------------------------ labelled cases */
const C = (text: string, qty: number, unit: string | null, expect: string[], kind: Kind): Case => ({ text, qty, unit, expect, kind });
const CEMENT = ["CEM-UT-53", "CEM-ACC-PPC", "CEM-AMB-PPC", "CEM-BIR-A1"];

export const CASES: Case[] = [
  // Clear English orders: one correct product each
  C("100 bag ultratech cement", 100, "bag", ["CEM-UT-53"], "clear"),
  C("50 bag ACC gold cement", 50, "bag", ["CEM-ACC-PPC"], "clear"),
  C("40 bag ambuja plus cement", 40, "bag", ["CEM-AMB-PPC"], "clear"),
  C("30 bag birla a1 cement", 30, "bag", ["CEM-BIR-A1"], "clear"),
  C("2000 kg tata tiscon 8mm", 2000, "kg", ["TMT-TAT-8"], "clear"),
  C("1500 kg jsw 12mm tmt", 1500, "kg", ["TMT-JSW-12"], "clear"),
  C("20 box kajaria 600x600 tiles", 20, "box", ["TIL-KAJ-600"], "clear"),
  C("15 box somany wall tile", 15, "box", ["TIL-SOM-WALL"], "clear"),
  C("10 box johnson parking tile", 10, "box", ["TIL-JOH-PARK"], "clear"),
  C("25 length supreme upvc pipe 1 inch", 25, "length", ["PIP-SUP-1IN"], "clear"),
  C("30 length astral cpvc 3/4 inch pipe", 30, "length", ["PIP-AST-075"], "clear"),
  C("8 length finolex swr pipe 4 inch", 8, "length", ["PIP-FIN-SWR4"], "clear"),
  C("2 pc hindware wall hung wc", 2, "pc", ["SAN-HIN-WC"], "clear"),
  C("5 pc cera wash basin", 5, "pc", ["SAN-CER-BAS"], "clear"),
  C("2 pc jaquar pillar cock", 2, "pc", ["SAN-JAQ-PIL"], "clear"),
  C("20 bag roff tile adhesive", 20, "bag", ["ADH-ROF-20"], "clear"),
  C("10 pc fevicol sh 1kg", 10, "pc", ["ADH-FEV-SH1"], "clear"),
  C("12 pc dr fixit lw", 12, "pc", ["ADH-DRF-LW"], "clear"),
  C("4 coil havells 2.5 wire", 4, "coil", ["ELE-HAV-25"], "clear"),
  C("3 coil polycab 1.5 wire", 3, "coil", ["ELE-POL-15"], "clear"),
  C("100 pc anchor roma switch", 100, "pc", ["ELE-ANC-SW6"], "clear"),
  C("50 pc philips 9w led bulb", 50, "pc", ["ELE-PHI-LED9"], "clear"),
  C("4 pc godrej mortise lock", 4, "pc", ["HAR-GOD-LCK"], "clear"),
  C("5 box wood screw", 5, "box", ["HAR-SCR-BOX"], "clear"),
  C("20 pair hettich hinges 4 inch", 20, "pair", ["HAR-HNG-4"], "clear"),
  C("2 bucket asian paints apex ultima", 2, "bucket", ["PNT-ASN-APX"], "clear"),
  C("3 bucket berger primer", 3, "bucket", ["PNT-BER-PRM"], "clear"),

  // Hinglish, shorthand and trade slang
  C("ultratech 50 bori chahiye", 50, "bori", ["CEM-UT-53"], "hinglish"),
  C("tata ka sariya 8mm 500 kg", 500, "kg", ["TMT-TAT-8"], "hinglish"),
  C("jsw sariya 12 mm - 800 kg", 800, "kg", ["TMT-JSW-12"], "hinglish"),
  C("kajaria 2x2 tile 12 peti", 12, "peti", ["TIL-KAJ-600"], "hinglish"),
  C("astral pauna inch pipe 10 length", 10, "length", ["PIP-AST-075"], "hinglish"),
  C("paanch pc jaquar tap", 5, "pc", ["SAN-JAQ-PIL"], "hinglish"),
  C("das coil havells wire 2.5mm", 10, "coil", ["ELE-HAV-25"], "hinglish"),
  C("commode hindware 1 pc", 1, "pc", ["SAN-HIN-WC"], "hinglish"),
  C("bees bag ambuja cement bhej dena", 20, "bag", ["CEM-AMB-PPC"], "hinglish"),
  C("opc 53 ultratech - 60 bag", 60, "bag", ["CEM-UT-53"], "hinglish"),
  C("polycab wire 1.5 mm 2 coil", 2, "coil", ["ELE-POL-15"], "hinglish"),
  C("fixit waterproofing 6 pc", 6, "pc", ["ADH-DRF-LW"], "hinglish"),

  // Ambiguous: several products fit; the system must ask, not guess
  C("50 bag ppc cement", 50, "bag", ["CEM-ACC-PPC", "CEM-AMB-PPC"], "ambiguous"),
  C("40 bag cement", 40, "bag", CEMENT, "ambiguous"),
  C("10 coil wire", 10, "coil", ["ELE-HAV-25", "ELE-POL-15"], "ambiguous"),
  C("500 kg sariya", 500, "kg", ["TMT-TAT-8", "TMT-JSW-12"], "ambiguous"),
  C("20 box tile", 20, "box", ["TIL-KAJ-600", "TIL-SOM-WALL", "TIL-JOH-PARK"], "ambiguous"),
  C("10 length pipe", 10, "length", ["PIP-SUP-1IN", "PIP-AST-075", "PIP-FIN-SWR4"], "ambiguous"),
  C("5 bucket paint", 5, "bucket", ["PNT-ASN-APX", "PNT-BER-PRM"], "ambiguous"),

  // A variant the business does not stock: a close product exists but is NOT what was asked
  C("20 bag white cement birla", 20, "bag", [], "variant_not_stocked"),
  C("1000 kg tata 16mm sariya", 1000, "kg", [], "variant_not_stocked"),
  C("5 coil havells 4 sq mm wire", 5, "coil", [], "variant_not_stocked"),
  C("10 box kajaria 800x800 tile", 10, "box", [], "variant_not_stocked"),
  C("4 bucket asian paints tractor emulsion", 4, "bucket", [], "variant_not_stocked"),
  C("6 length supreme pipe 2 inch", 6, "length", [], "variant_not_stocked"),
  C("3 pc jaquar shower", 3, "pc", [], "variant_not_stocked"),
  C("10 pc philips 20w led batten", 10, "pc", [], "variant_not_stocked"),
  C("10 bag birla wallcare putty", 10, "bag", [], "variant_not_stocked"),

  // Not in the catalogue at all
  C("5000 pc red bricks", 5000, "pc", [], "not_in_catalogue"),
  C("20 pc pvc door", 20, "pc", [], "not_in_catalogue"),
  C("2 pc kitchen sink", 2, "pc", [], "not_in_catalogue"),
  C("15 bag river sand", 15, "bag", [], "not_in_catalogue"),
];

/* ------------------------------------------------------------------ run */
type Row = Case & { parsedQty: number | null; parsedUnit: string | null; product: string | null; status: string; confidence: number };

function run() {
  const catalogue = loadCatalogue();
  const rows: Row[] = CASES.map((c) => {
    const item = parseOrderText(c.text).items[0];
    const m = item ? matchProduct(item.product_query, catalogue) : { product_id: null, status: "not_found", confidence: 0 };
    return { ...c, parsedQty: item?.quantity ?? null, parsedUnit: item?.unit ?? null, product: m.product_id, status: m.status, confidence: m.confidence };
  });

  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);
  const single = rows.filter((r) => r.kind === "clear" || r.kind === "hinglish");
  const mustAsk = rows.filter((r) => r.kind !== "clear" && r.kind !== "hinglish");
  const verified = rows.filter((r) => r.status === "matched");
  const unsafe = verified.filter((r) => r.expect.length !== 1 || r.product !== r.expect[0]);

  const metrics = {
    cases: rows.length,
    catalogue_products: catalogue.length,
    parsing: {
      quantity_accuracy_pct: pct(rows.filter((r) => r.parsedQty === r.qty).length, rows.length),
      unit_accuracy_pct: pct(rows.filter((r) => normaliseUnit(r.parsedUnit) === normaliseUnit(r.unit)).length, rows.length),
    },
    matching_on_orderable_lines: {
      lines: single.length,
      top1_product_accuracy_pct: pct(single.filter((r) => r.product === r.expect[0]).length, single.length),
      auto_verified_pct: pct(single.filter((r) => r.status === "matched").length, single.length),
      sent_for_human_check_pct: pct(single.filter((r) => r.status !== "matched").length, single.length),
    },
    safety: {
      auto_verified_lines: verified.length,
      wrong_product_auto_verified: unsafe.length,
      auto_verify_precision_pct: pct(verified.length - unsafe.length, verified.length),
      risky_lines: mustAsk.length,
      risky_lines_flagged_for_human_pct: pct(mustAsk.filter((r) => r.status !== "matched").length, mustAsk.length),
    },
    by_kind: Object.fromEntries(
      (["clear", "hinglish", "ambiguous", "variant_not_stocked", "not_in_catalogue"] as Kind[]).map((k) => {
        const ks = rows.filter((r) => r.kind === k);
        return [k, { lines: ks.length, auto_verified: ks.filter((r) => r.status === "matched").length, correct_top1: ks.filter((r) => r.expect.includes(r.product ?? "")).length }];
      }),
    ),
  };
  return { metrics, rows, unsafe };
}

describe("Order Desk evaluation", () => {
  const { metrics, rows, unsafe } = run();
  writeFileSync(join(__dirname, "results.json"), JSON.stringify({ generated_by: "npm run eval", metrics, rows }, null, 2) + "\n");
  console.log(JSON.stringify(metrics, null, 2));
  const misses = rows.filter((r) => (r.kind === "clear" || r.kind === "hinglish") && (r.product !== r.expect[0] || r.status !== "matched"));
  if (misses.length) console.log("Orderable lines not auto-verified or mismatched:\n" + misses.map((r) => `  ${r.text}  →  ${r.product ?? "none"} (${r.status}, ${r.confidence})`).join("\n"));

  it("loads the full demo catalogue", () => expect(metrics.catalogue_products).toBe(27));
  it("never auto-verifies a wrong or ambiguous product", () => expect(unsafe.map((r) => r.text)).toEqual([]));
});
