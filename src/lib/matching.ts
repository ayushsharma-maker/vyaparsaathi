/**
 * Deterministic catalogue matching. Takes what the customer asked for (free text) and finds
 * the best product in the business's own catalogue, with a confidence score and alternatives.
 */

export type CatalogueProduct = {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  unit: string;
  aliases: string[];
  sku?: string | null;
};

export type MatchCandidate = { product_id: string; name: string; score: number };

export type MatchResult = {
  product_id: string | null;
  confidence: number; // 0..1
  status: "matched" | "check" | "not_found";
  alternatives: MatchCandidate[];
  /** Descriptive words from the customer's text that the matched product does not contain (e.g. "white"). */
  unmatched?: string[];
};

const SYNONYMS: Record<string, string> = {
  sariya: "tmt",
  saria: "tmt",
  sarya: "tmt",
  rod: "tmt",
  rods: "tmt",
  bori: "bag",
  bags: "bag",
  commode: "wc",
  toilet: "wc",
  tap: "cock",
  washbasin: "basin",
  tiles: "tile",
  pipes: "pipe",
  wires: "wire",
  switches: "switch",
  bulbs: "bulb",
  locks: "lock",
  screws: "screw",
  hinge: "hinges",
  "2x2": "600x600",
  "24x24": "600x600",
  ultra: "ultratech",
  paint: "paints",
};

const STOPWORDS = new Set([
  "ke", "ki", "ka", "ko", "se", "chahiye", "chaiye", "bhi", "bhej", "bhejna", "dena", "de", "wali", "wala", "wale", "aur", "and", "the", "of",
  "for", "please", "pls", "plz", "nos", "no", "pcs", "pc", "piece", "pieces", "tin", "tins", "inch", "sq", "mm", "with", "a", "an", "hai", "haan",
  "ji", "bhai", "sir", "send", "need", "want", "chahie", "bag", "kg", "box", "boxes", "coil", "coils", "length", "lengths", "ltr", "litre",
  "liter", "pair", "pairs", "bucket", "buckets", "grade",
]);

export function normalise(text: string): string[] {
  const t = text
    .toLowerCase()
    .replace(/(\d)\s*(mm|w|a|l|kg)\b/g, "$1$2")
    .replace(/(\d)\s*["”]/g, "$1 inch")
    .replace(/[^a-z0-9./x+ ]/g, " ");
  return t
    .split(/\s+/)
    .map((w) => w.replace(/^[./]+|[./]+$/g, ""))
    .filter(Boolean)
    .map((w) => SYNONYMS[w] ?? w);
}

function productTokens(p: CatalogueProduct): Set<string> {
  const words = [p.name, p.brand ?? "", p.category, ...(p.aliases ?? [])].join(" ");
  const toks = new Set(normalise(words));
  for (const t of [...toks]) {
    const m = t.match(/^(\d+(?:\.\d+)?)(mm|w|a|l|kg)$/);
    if (m) toks.add(m[1]);
  }
  return toks;
}

const isSize = (t: string) => /\d/.test(t);

export function matchProduct(query: string, catalogue: CatalogueProduct[]): MatchResult {
  const q = normalise(query).filter((w) => !STOPWORDS.has(w));
  if (q.length === 0 || catalogue.length === 0) return { product_id: null, confidence: 0, status: "not_found", alternatives: [] };

  const scored = catalogue.map((p) => {
    const toks = productTokens(p);
    const brandToks = new Set(normalise(p.brand ?? ""));
    let total = 0;
    let hit = 0;
    let sizeMisses = 0;
    const missed: string[] = [];
    for (const w of q) {
      const weight = brandToks.has(w) ? 2.5 : isSize(w) ? 1.5 : 1;
      total += weight;
      const bare = w.replace(/^(\d+(?:\.\d+)?)(mm|w|a|l|kg)$/, "$1");
      if (toks.has(w) || toks.has(bare)) hit += weight;
      else if (isSize(w)) {
        if ([...toks].some(isSize)) sizeMisses += 1;
      } else {
        const partial = [...toks].some((t) => t.length > 3 && w.length > 3 && (t.startsWith(w) || w.startsWith(t)));
        if (partial) hit += weight * 0.7;
        else if (w.length >= 3) missed.push(w);
      }
    }
    const score = Math.max(0, hit / total - sizeMisses * 0.15);
    return { product_id: p.id, name: p.name, score: Math.round(score * 100) / 100, missed };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const second = scored[1];
  const alternatives = scored.slice(0, 4).filter((s) => s.score > 0.2).map(({ product_id, name, score }) => ({ product_id, name, score }));

  if (!best || best.score < 0.4) return { product_id: null, confidence: best?.score ?? 0, status: "not_found", alternatives };
  const gap = best.score - (second?.score ?? 0);
  // A word the customer used that this product does not have (e.g. "white cement" vs a grey cement)
  // means it may be a different product: never auto-verify it.
  const status = best.score >= 0.7 && gap >= 0.12 && best.missed.length === 0 ? "matched" : "check";
  return { product_id: best.product_id, confidence: best.score, status, alternatives, unmatched: best.missed };
}

const UNIT_MAP: Record<string, string> = {
  bag: "bag", bags: "bag", bori: "bag", katta: "bag",
  kg: "kg", kgs: "kg", kilo: "kg",
  box: "box", boxes: "box", peti: "box", carton: "box",
  pc: "pc", pcs: "pc", piece: "pc", pieces: "pc", nos: "pc", no: "pc", tin: "pc", tins: "pc", unit: "pc", units: "pc",
  coil: "coil", coils: "coil", bundle: "coil", roll: "coil",
  length: "length", lengths: "length",
  pair: "pair", pairs: "pair", jodi: "pair",
  bucket: "bucket", buckets: "bucket", drum: "bucket",
  ltr: "l", litre: "l", liter: "l", l: "l",
};

export function normaliseUnit(u: string | null | undefined): string | null {
  if (!u) return null;
  return UNIT_MAP[u.toLowerCase().trim()] ?? u.toLowerCase().trim();
}

export const UNIT_WORDS = Object.keys(UNIT_MAP);
